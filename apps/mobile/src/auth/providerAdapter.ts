/**
 * Mobile Provider Authentication Adapter
 *
 * Implements real identity provider integration for the mobile shell (Android + iOS):
 * - Interfaces with Supabase Auth service (GoTrue) over HTTP transport.
 * - Manages session lifecycle: sign-up, sign-in, recovery, refresh, and sign-out.
 * - Stores credentials exclusively in OS-backed secure storage (expo-secure-store).
 * - Restricts memory storage to tests; never falls back to unencrypted storage.
 * - Enforces flow-initiated deep link callbacks with PKCE code exchange or token verification.
 * - Verifies restored sessions against the provider before exposing private content.
 * - Explicitly handles credential deletion failures on sign-out to prevent silent session restoration.
 * - Quarantines uncommitted drafts on logout to prevent cross-account data leakage.
 */

import { parseDeepLinkUrl, type Profile, type UpdatePreferencesRequest } from '@daynori/contracts';
import {
  ApiAuthError,
  ApiClientError,
  ApiRateLimitError,
  createApiClient,
} from '@daynori/api-client';
import { getMobileRuntimeConfig, mobileApiTimeoutMs } from '../config/runtime.js';
import {
  defaultSecureStorage,
  SecureStorageError,
  type SecureStoreContract,
} from './secureStorage.js';
import {
  DraftQuarantineManager,
  defaultDraftQuarantine,
  type QuarantinedDraft,
} from './draftQuarantine.js';

export interface MobileUser {
  id: string;
  email: string;
  name: string;
  workspaceId: string | null;
}

export type AuthFailureCode =
  | 'invalid_credentials'
  | 'verification_required'
  | 'rate_limited'
  | 'unavailable'
  | 'invalid_input'
  | 'unknown';

export interface AuthResult {
  success: boolean;
  requiresVerification?: boolean;
  message?: string;
  error?: string;
  /** Typed failure class for UI — never use to claim invalid credentials on outages. */
  failureCode?: AuthFailureCode;
}

export type WorkspaceProvisionStatus =
  'ready' | 'unavailable' | 'unauthenticated' | 'rate_limited' | 'conflict';

export interface WorkspaceProvisionResult {
  status: WorkspaceProvisionStatus;
  workspaceId: string | null;
  message?: string;
}

export interface InitiatedAuthFlow {
  state: string;
  nonce: string;
  codeVerifier: string;
  initiatedAt: number;
  type: 'signup' | 'signin' | 'recovery';
}

export interface ProviderClientContract {
  signUp(params: { email: string; password: string; displayName?: string }): Promise<AuthResult>;
  signInWithPassword(params: { email: string; password: string }): Promise<{
    user: MobileUser;
    accessToken: string;
    refreshToken: string;
  }>;
  verifyToken(accessToken: string): Promise<MobileUser | null>;
  refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }>;
  recoverPassword(email: string): Promise<AuthResult>;
  logout(accessToken: string): Promise<void>;
  exchangeCode(
    code: string,
    codeVerifier: string
  ): Promise<{
    user: MobileUser;
    accessToken: string;
    refreshToken: string;
  }>;
  provisionWorkspace?(token: string): Promise<{ workspaceId: string }>;
  getPreferences?(token: string): Promise<Profile | null>;
  updatePreferences?(token: string, params: UpdatePreferencesRequest): Promise<Profile | null>;
}

function createTimeoutSignal(ms: number): AbortSignal {
  const anySignal = AbortSignal as unknown as { timeout?: (m: number) => AbortSignal };
  if (typeof anySignal.timeout === 'function') {
    return anySignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export const SEC_KEY_ACCESS_TOKEN = 'daynori_sec_access_token';
export const SEC_KEY_REFRESH_TOKEN = 'daynori_sec_refresh_token';
export const SEC_KEY_USER_ID = 'daynori_sec_user_id';
export const SEC_KEY_USER_EMAIL = 'daynori_sec_user_email';
export const SEC_KEY_USER_NAME = 'daynori_sec_user_name';
export const SEC_KEY_WORKSPACE_ID = 'daynori_sec_workspace_id';
export const SEC_KEY_SESSION_REVOKED = 'daynori_sec_session_revoked';
export const SEC_KEY_PENDING_FLOW = 'daynori_sec_pending_flow';

/** The provider gave no verdict: no connection, a timeout, or a server fault. */
export class ProviderUnreachableError extends Error {
  /** Zero marks a connection failure, so sync retries instead of ending the session. */
  readonly statusCode = 0;

  constructor(cause?: unknown) {
    super('Authentication service unavailable', { cause });
    this.name = 'ProviderUnreachableError';
  }
}

/** Renew this long before expiry, so a request never leaves with a token about to lapse. */
const RENEW_BEFORE_MS = 60_000;

/** When an access token lapses, or null if it does not say. The server still verifies it. */
function tokenExpiry(accessToken: string): number | null {
  try {
    const body = accessToken.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(body.padEnd(Math.ceil(body.length / 4) * 4, '=')));
    const exp = (claims as { exp?: unknown } | null)?.exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export class MobileProviderAuthAdapter {
  private authenticated: boolean = false;
  private currentUser: MobileUser | null = null;
  private pendingDestination: string | null = null;
  private listeners: Array<() => void> = [];

  private secureStore: SecureStoreContract;
  private quarantineManager: DraftQuarantineManager;
  private supabaseUrl: string;
  private supabaseAnonKey: string;
  private apiBaseUrl: string;
  private requestTimeoutMs: number;
  private customProvider: ProviderClientContract | null = null;

  // Active initiated authentication flow awaiting callback
  private pendingFlow: InitiatedAuthFlow | null = null;

  // Cache of processed nonces / tokens to prevent replay attacks (10 minute window)
  private processedNonces = new Map<string, number>();

  /** Single-flight guard for personal workspace provision (idempotent). */
  private provisionInFlight: Promise<WorkspaceProvisionResult> | null = null;

  /** Refresh tokens are single use, so callers share one renewal. */
  private renewInFlight: Promise<string | null> | null = null;

  /** Monotonic generation so late responses after sign-out/switch are ignored. */
  private sessionGeneration = 0;

  constructor(
    options?:
      | {
          secureStore?: SecureStoreContract;
          quarantineManager?: DraftQuarantineManager;
          supabaseUrl?: string;
          supabaseAnonKey?: string;
          apiBaseUrl?: string;
          requestTimeoutMs?: number;
          initialAuthenticated?: boolean;
          providerClient?: ProviderClientContract;
        }
      | boolean
  ) {
    const opts = typeof options === 'boolean' ? { initialAuthenticated: options } : options;
    this.secureStore = opts?.secureStore ?? defaultSecureStorage;
    this.quarantineManager = opts?.quarantineManager ?? defaultDraftQuarantine;
    // Phase 77: restore durable quarantine after process restart (best-effort).
    void this.quarantineManager.hydrate().catch(() => undefined);
    const runtime = getMobileRuntimeConfig();
    this.supabaseUrl = opts?.supabaseUrl ?? runtime.supabaseUrl;
    this.supabaseAnonKey = opts?.supabaseAnonKey ?? runtime.supabaseAnonKey;
    this.apiBaseUrl = opts?.apiBaseUrl ?? runtime.apiBaseUrl;
    // Align GoTrue fetches with API timeout — a 5s default caused false "not signed in"
    // on cold local providers while the session was still establishing.
    this.requestTimeoutMs =
      opts?.requestTimeoutMs ?? (process.env['NODE_ENV'] === 'test' ? 1000 : mobileApiTimeoutMs);
    this.customProvider = opts?.providerClient ?? null;

    if (opts?.initialAuthenticated) {
      this.authenticated = true;
      this.currentUser = {
        id: 'usr_synthetic_initial',
        email: 'user@daynori.local',
        name: 'Alex Morgan',
        workspaceId: null,
      };
    }
  }

  public isAuthenticated(): boolean {
    return this.authenticated;
  }

  public getCurrentUser(): MobileUser | null {
    return this.currentUser;
  }

  public getPendingDestination(): string | null {
    return this.pendingDestination;
  }

  public setPendingDestination(dest: string | null): void {
    this.pendingDestination = dest;
  }

  public async getAccessToken(): Promise<string | null> {
    try {
      return await this.getRequestToken();
    } catch {
      return null;
    }
  }

  /**
   * A token for the next request, renewed first when it is about to lapse. Throws when it cannot
   * be renewed for lack of a connection: a request sent without one would look like a sign-out.
   */
  public async getRequestToken(): Promise<string | null> {
    const token = await this.secureStore.getItemAsync(SEC_KEY_ACCESS_TOKEN);
    if (!token || !this.authenticated) return token;
    const expiry = tokenExpiry(token);
    if (expiry === null || expiry - Date.now() > RENEW_BEFORE_MS) return token;
    return this.renewAccessToken();
  }

  private renewAccessToken(): Promise<string | null> {
    this.renewInFlight ??= this.runRenewAccessToken().finally(() => {
      this.renewInFlight = null;
    });
    return this.renewInFlight;
  }

  /** Throws ProviderUnreachableError when there is no verdict; the saved session is then kept. */
  private async runRenewAccessToken(): Promise<string | null> {
    const generation = this.sessionGeneration;
    const refreshToken = await this.secureStore.getItemAsync(SEC_KEY_REFRESH_TOKEN);
    let renewed: { accessToken: string; refreshToken: string } | null = null;
    if (refreshToken) {
      try {
        renewed = this.customProvider
          ? await this.customProvider.refreshToken(refreshToken)
          : await this.fetchProviderRefresh(refreshToken);
      } catch (err) {
        if (err instanceof ProviderUnreachableError) throw err;
      }
    }
    // Signed out or switched account while waiting: this answer belongs to nobody.
    if (generation !== this.sessionGeneration) return null;
    if (!renewed) {
      await this.clearStoredCredentials();
      this.authenticated = false;
      this.currentUser = null;
      this.notify();
      return null;
    }
    await this.secureStore.setItemAsync(SEC_KEY_REFRESH_TOKEN, renewed.refreshToken);
    await this.secureStore.setItemAsync(SEC_KEY_ACCESS_TOKEN, renewed.accessToken);
    return renewed.accessToken;
  }

  public getSessionGeneration(): number {
    return this.sessionGeneration;
  }

  /**
   * Idempotently provision or resolve the personal workspace for the authenticated mobile user.
   * Sign-in success remains distinct from workspace readiness.
   */
  public async provisionPersonalWorkspace(): Promise<string | null> {
    const result = await this.provisionPersonalWorkspaceDetailed();
    return result.workspaceId;
  }

  public async provisionPersonalWorkspaceDetailed(): Promise<WorkspaceProvisionResult> {
    if (this.provisionInFlight) {
      return this.provisionInFlight;
    }

    this.provisionInFlight = this.runProvisionPersonalWorkspace().finally(() => {
      this.provisionInFlight = null;
    });
    return this.provisionInFlight;
  }

  private async runProvisionPersonalWorkspace(): Promise<WorkspaceProvisionResult> {
    const generation = this.sessionGeneration;
    if (!this.currentUser) {
      return { status: 'unauthenticated', workspaceId: null, message: 'Sign in required.' };
    }

    // Already resolved for this session — do not create a duplicate workspace.
    if (this.currentUser.workspaceId) {
      return { status: 'ready', workspaceId: this.currentUser.workspaceId };
    }

    const token = await this.getAccessToken();
    if (!token) {
      return {
        status: 'unauthenticated',
        workspaceId: null,
        message: 'Session token missing. Sign in again.',
      };
    }

    if (this.customProvider?.provisionWorkspace) {
      try {
        const res = await this.customProvider.provisionWorkspace(token);
        if (generation !== this.sessionGeneration) {
          return {
            status: 'unavailable',
            workspaceId: null,
            message: 'Account changed during workspace setup.',
          };
        }
        this.currentUser.workspaceId = res.workspaceId;
        await this.secureStore.setItemAsync(SEC_KEY_WORKSPACE_ID, res.workspaceId);
        this.notify();
        return { status: 'ready', workspaceId: res.workspaceId };
      } catch {
        return {
          status: 'unavailable',
          workspaceId: null,
          message: 'Workspace setup is temporarily unavailable. Retry without signing in again.',
        };
      }
    }

    try {
      const apiClient = createApiClient({
        baseUrl: this.apiBaseUrl,
        token,
        defaultTimeoutMs: mobileApiTimeoutMs,
      });

      // Resolve existing personal workspace first (idempotent; avoids duplicate provision).
      try {
        const existing = await apiClient.getPersonalWorkspace();
        const existingId = existing.data?.id;
        if (existingId && generation === this.sessionGeneration) {
          this.currentUser.workspaceId = existingId;
          await this.secureStore.setItemAsync(SEC_KEY_WORKSPACE_ID, existingId);
          this.notify();
          return { status: 'ready', workspaceId: existingId };
        }
      } catch (err) {
        if (err instanceof ApiAuthError) {
          return {
            status: 'unauthenticated',
            workspaceId: null,
            message: 'Session expired. Sign in again.',
          };
        }
        // 404 / not found → continue to provision
      }

      const res = await apiClient.provisionPersonalWorkspace({
        displayName: this.currentUser.name,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || undefined,
      });
      const wsId = res.data.workspace.id;
      if (generation !== this.sessionGeneration) {
        return {
          status: 'unavailable',
          workspaceId: null,
          message: 'Account changed during workspace setup.',
        };
      }
      this.currentUser.workspaceId = wsId;
      await this.secureStore.setItemAsync(SEC_KEY_WORKSPACE_ID, wsId);
      this.notify();
      return { status: 'ready', workspaceId: wsId };
    } catch (err) {
      if (err instanceof ApiRateLimitError) {
        return {
          status: 'rate_limited',
          workspaceId: null,
          message: 'Too many workspace setup attempts. Wait and retry.',
        };
      }
      if (err instanceof ApiAuthError) {
        return {
          status: 'unauthenticated',
          workspaceId: null,
          message: 'Session expired. Sign in again.',
        };
      }
      if (err instanceof ApiClientError && err.statusCode === 409) {
        // Concurrent provision — resolve personal workspace once more.
        try {
          const apiClient = createApiClient({
            baseUrl: this.apiBaseUrl,
            token,
            defaultTimeoutMs: mobileApiTimeoutMs,
          });
          const existing = await apiClient.getPersonalWorkspace();
          const existingId = existing.data?.id;
          if (existingId && generation === this.sessionGeneration) {
            this.currentUser.workspaceId = existingId;
            await this.secureStore.setItemAsync(SEC_KEY_WORKSPACE_ID, existingId);
            this.notify();
            return { status: 'ready', workspaceId: existingId };
          }
        } catch {
          /* fall through */
        }
        return {
          status: 'conflict',
          workspaceId: null,
          message: 'Workspace setup conflict. Retry.',
        };
      }
      return {
        status: 'unavailable',
        workspaceId: null,
        message: 'Workspace setup is temporarily unavailable. Your sign-in was kept.',
      };
    }
  }

  /**
   * Fetch actor profile and synced preferences.
   */
  public async getPreferences(): Promise<Profile | null> {
    if (!this.currentUser) return null;
    const token = await this.getAccessToken();
    if (!token) return null;

    if (this.customProvider?.getPreferences) {
      return this.customProvider.getPreferences(token);
    }

    try {
      const apiClient = createApiClient({
        baseUrl: this.apiBaseUrl,
        token,
        defaultTimeoutMs: mobileApiTimeoutMs,
      });
      const res = await apiClient.getUserPreferences();
      return res.data;
    } catch {
      return null;
    }
  }

  /**
   * Update actor preferences with revision concurrency control.
   */
  public async updatePreferences(params: UpdatePreferencesRequest): Promise<Profile | null> {
    if (!this.currentUser) return null;
    const token = await this.getAccessToken();
    if (!token) return null;

    if (this.customProvider?.updatePreferences) {
      return this.customProvider.updatePreferences(token, params);
    }

    try {
      const apiClient = createApiClient({
        baseUrl: this.apiBaseUrl,
        token,
        defaultTimeoutMs: mobileApiTimeoutMs,
      });
      const res = await apiClient.updateUserPreferences(params);
      return res.data;
    } catch {
      return null;
    }
  }

  /**
   * Restores the saved session when the app starts.
   * A rejected session is wiped. With no verdict, the device reopens its own encrypted data
   * (ADR 0077); every server request is still authorized by the server.
   */
  public async restoreSession(): Promise<boolean> {
    try {
      if ((await this.secureStore.getItemAsync(SEC_KEY_SESSION_REVOKED)) === 'true') {
        await this.clearStoredCredentials();
      } else {
        const accessToken = await this.secureStore.getItemAsync(SEC_KEY_ACCESS_TOKEN);
        if (accessToken) {
          const user = await this.verifySavedSession(accessToken);
          if (user) {
            this.currentUser = user;
            this.authenticated = true;
            this.notify();
            return true;
          }
          await this.clearStoredCredentials();
        }
      }
    } catch {
      // Storage error: fail safely without exposing the private session.
    }

    this.authenticated = false;
    this.currentUser = null;
    return false;
  }

  /** The saved session's owner, or null when the provider rejects it. */
  private async verifySavedSession(accessToken: string): Promise<MobileUser | null> {
    const verify = (token: string) =>
      this.customProvider ? this.customProvider.verifyToken(token) : this.fetchProviderUser(token);
    const [savedId, workspaceId] = await Promise.all([
      this.secureStore.getItemAsync(SEC_KEY_USER_ID),
      this.secureStore.getItemAsync(SEC_KEY_WORKSPACE_ID),
    ]);
    try {
      let user = await verify(accessToken);
      if (!user) {
        const renewed = await this.renewAccessToken();
        user = renewed ? await verify(renewed) : null;
      }
      if (!user) return null;
      const isSameOwner = !savedId || savedId === user.id;
      return { ...user, workspaceId: isSameOwner ? workspaceId : null };
    } catch (err) {
      if (!(err instanceof ProviderUnreachableError) || !savedId) throw err;
      const email = (await this.secureStore.getItemAsync(SEC_KEY_USER_EMAIL)) ?? '';
      const name = (await this.secureStore.getItemAsync(SEC_KEY_USER_NAME)) ?? email;
      return { id: savedId, email, name, workspaceId };
    }
  }

  /**
   * Register a new user with Supabase Auth. Fails safely on provider outages.
   */
  public async signUp(params: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<AuthResult> {
    if (this.customProvider) {
      return this.customProvider.signUp(params);
    }

    const normalizedEmail = params.email.toLowerCase().trim();

    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/signup`, {
        method: 'POST',
        signal: createTimeoutSignal(this.requestTimeoutMs),
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password: params.password,
          data: { display_name: params.displayName },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        // A session at once means this server does not ask for confirmation: no email will come.
        if (typeof data.access_token === 'string') {
          const signedIn = await this.signInWithPassword(params);
          return signedIn.success ? { success: true, requiresVerification: false } : signedIn;
        }
        await this.initiateAuthFlowAsync('signup');
        return {
          success: true,
          requiresVerification: true,
          message: 'Verification email sent. Please check your inbox.',
        };
      }

      return {
        success: false,
        error: data.msg || data.message || data.error_description || 'Sign up failed',
      };
    } catch {
      return {
        success: false,
        error: 'Authentication service unavailable',
      };
    }
  }

  /**
   * Sign in with password. Stores session in OS-backed secure storage upon verification.
   */
  public async signInWithPassword(params: {
    email: string;
    password: string;
  }): Promise<AuthResult> {
    const email = params.email?.trim() ?? '';
    if (!email || !params.password) {
      return {
        success: false,
        error: 'Enter your email and password.',
        failureCode: 'invalid_input',
      };
    }

    if (this.customProvider) {
      try {
        const result = await this.customProvider.signInWithPassword({
          email,
          password: params.password,
        });
        this.sessionGeneration += 1;
        await this.persistSession(result.user, result.accessToken, result.refreshToken);
        return { success: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid email or password';
        const unavailable = /unavailable|network|timeout|fetch/i.test(msg);
        return {
          success: false,
          error: unavailable ? 'Authentication service unavailable' : msg,
          failureCode: unavailable ? 'unavailable' : 'invalid_credentials',
        };
      }
    }

    const normalizedEmail = email.toLowerCase();

    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        signal: createTimeoutSignal(this.requestTimeoutMs),
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password: params.password,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const user: MobileUser = {
          id: data.user.id,
          email: data.user.email,
          name: data.user.user_metadata?.display_name || data.user.email.split('@')[0],
          workspaceId: null, // explicit until provision succeeds
        };

        this.sessionGeneration += 1;
        await this.persistSession(user, data.access_token, data.refresh_token);
        return { success: true };
      }

      if (res.status === 429) {
        return {
          success: false,
          error: 'Too many sign-in attempts. Wait and retry.',
          failureCode: 'rate_limited',
        };
      }
      if (res.status >= 500) {
        return {
          success: false,
          error: 'Authentication service unavailable',
          failureCode: 'unavailable',
        };
      }
      const msg = String(data.msg || data.error_description || data.error || '');
      if (/confirm|verif/i.test(msg)) {
        return {
          success: false,
          error: 'Email verification required before signing in.',
          failureCode: 'verification_required',
          requiresVerification: true,
        };
      }
      return {
        success: false,
        error: 'Invalid email or password',
        failureCode: 'invalid_credentials',
      };
    } catch {
      return {
        success: false,
        error: 'Authentication service unavailable',
        failureCode: 'unavailable',
      };
    }
  }

  /**
   * Password recovery request.
   */
  public async recoverPassword(email: string): Promise<AuthResult> {
    if (this.customProvider) {
      return this.customProvider.recoverPassword(email);
    }

    const normalizedEmail = email.toLowerCase().trim();
    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/recover`, {
        method: 'POST',
        signal: createTimeoutSignal(this.requestTimeoutMs),
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify({ email: normalizedEmail }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return {
          success: false,
          error: data.msg || data.message || 'Password recovery request failed',
        };
      }
      await this.initiateAuthFlowAsync('recovery');
    } catch {
      return {
        success: false,
        error: 'Authentication service unavailable',
      };
    }

    return {
      success: true,
      message: 'Password recovery email sent if account exists.',
    };
  }

  /**
   * Initiates an authentication flow (OAuth, magic link, email confirmation).
   * Generates and stores anti-replay state, nonce, and PKCE verifier.
   * Persists into OS-backed secure storage so process death / cold restart preserves pending flow.
   */
  public initiateAuthFlow(type: 'signup' | 'signin' | 'recovery' = 'signin'): {
    state: string;
    nonce: string;
    codeVerifier: string;
  } {
    const state = crypto.randomUUID();
    const nonce = crypto.randomUUID();
    const codeVerifier =
      crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    const flow: InitiatedAuthFlow = { state, nonce, codeVerifier, initiatedAt: Date.now(), type };
    this.pendingFlow = flow;
    this.secureStore.setItemAsync(SEC_KEY_PENDING_FLOW, JSON.stringify(flow)).catch(() => {});
    return { state, nonce, codeVerifier };
  }

  /**
   * Asynchronously initiates an auth flow, awaiting OS-backed secure storage persistence.
   */
  public async initiateAuthFlowAsync(type: 'signup' | 'signin' | 'recovery' = 'signin'): Promise<{
    state: string;
    nonce: string;
    codeVerifier: string;
  }> {
    const flow = this.initiateAuthFlow(type);
    try {
      await this.secureStore.setItemAsync(SEC_KEY_PENDING_FLOW, JSON.stringify(this.pendingFlow));
    } catch {
      // Secure storage write failure
    }
    return flow;
  }

  /**
   * Deep link authentication callback processor.
   * Requires matching initiated flow (restored from secure storage across cold starts if needed),
   * enforces replay protection, rejects unsolicited tokens, and performs provider-verified code exchange.
   */
  public async handleDeepLink(url: string): Promise<AuthResult> {
    // 1. Parse and validate URL structure
    const parseResult = parseDeepLinkUrl(url);
    if (!parseResult.success || !parseResult.payload) {
      return { success: false, error: 'Invalid or unsupported deep link format' };
    }

    const payload = parseResult.payload;

    if (payload.type !== 'auth') {
      return { success: false, error: 'Not an authentication deep link' };
    }

    if (payload.error) {
      return {
        success: false,
        error: `Authentication failed: ${payload.error}`,
      };
    }

    // 2. Validate against initiated flow; restore from secure storage across process restart if needed
    const now = Date.now();
    let flow = this.pendingFlow;
    if (!flow) {
      try {
        const storedFlow = await this.secureStore.getItemAsync(SEC_KEY_PENDING_FLOW);
        if (storedFlow) {
          const parsed = JSON.parse(storedFlow) as InitiatedAuthFlow;
          if (now - parsed.initiatedAt <= 10 * 60 * 1000) {
            flow = parsed;
            this.pendingFlow = parsed;
          } else {
            await this.secureStore.deleteItemAsync(SEC_KEY_PENDING_FLOW).catch(() => {});
          }
        }
      } catch {
        flow = null;
      }
    }

    if (!flow || now - flow.initiatedAt > 10 * 60 * 1000) {
      this.pendingFlow = null;
      await this.secureStore.deleteItemAsync(SEC_KEY_PENDING_FLOW).catch(() => {});
      return {
        success: false,
        error: 'No initiated authentication flow found (unsolicited or expired callback rejected)',
      };
    }

    // 3. Binding check: state or nonce must match initiated flow
    const matchingId = payload.nonce || payload.state;
    if (!matchingId || (matchingId !== flow.nonce && matchingId !== flow.state)) {
      return {
        success: false,
        error: 'State or nonce does not match initiated authentication flow',
      };
    }

    // 4. Anti-replay protection
    if (this.processedNonces.has(matchingId)) {
      return {
        success: false,
        error: 'Authentication link has already been used (replay rejected)',
      };
    }
    this.processedNonces.set(matchingId, now);

    // Clean up expired nonces
    for (const [nonce, timestamp] of this.processedNonces.entries()) {
      if (now - timestamp > 10 * 60 * 1000) {
        this.processedNonces.delete(nonce);
      }
    }

    // 5. Genuine provider verification / code exchange
    // Reject unsolicited raw tokens; code exchange is mandatory for security
    if (!payload.code) {
      this.pendingFlow = null;
      await this.secureStore.deleteItemAsync(SEC_KEY_PENDING_FLOW).catch(() => {});
      return {
        success: false,
        error: 'Callback missing authorization code: unsolicited token logins are forbidden',
      };
    }

    try {
      let verifiedUser: MobileUser;
      let accessToken: string;
      let refreshToken: string;

      if (this.customProvider) {
        const res = await this.customProvider.exchangeCode(payload.code, flow.codeVerifier);
        verifiedUser = res.user;
        accessToken = res.accessToken;
        refreshToken = res.refreshToken;
      } else {
        const ex = await this.fetchProviderCodeExchange(payload.code, flow.codeVerifier);
        verifiedUser = ex.user;
        accessToken = ex.accessToken;
        refreshToken = ex.refreshToken;
      }

      this.pendingFlow = null;
      await this.secureStore.deleteItemAsync(SEC_KEY_PENDING_FLOW).catch(() => {});
      await this.persistSession(verifiedUser, accessToken, refreshToken);
      return { success: true };
    } catch (err) {
      this.pendingFlow = null;
      await this.secureStore.deleteItemAsync(SEC_KEY_PENDING_FLOW).catch(() => {});
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Provider authentication verification failed',
      };
    }
  }

  /**
   * Sign out user.
   * Revokes server session, clears OS-backed secure storage, and quarantines uncommitted drafts.
   * Explicitly propagates credential deletion failures to prevent silent restoration.
   */
  public async signOut(uncommittedDraft?: Record<string, unknown>): Promise<void> {
    const userToSignOut = this.currentUser;
    if (userToSignOut && uncommittedDraft && Object.keys(uncommittedDraft).length > 0) {
      this.quarantineManager.quarantineDraft(
        userToSignOut.id,
        'mobile_uncommitted_draft',
        uncommittedDraft
      );
      try {
        await this.quarantineManager.flush();
      } catch {
        // Quarantine remains in memory; secure-store flush failure must not block sign-out.
      }
    }

    // Bump generation first so in-flight provision/sign-in cannot apply to the next account.
    this.sessionGeneration += 1;
    this.provisionInFlight = null;

    // Immediately revoke authenticated state in memory and notify listeners
    this.authenticated = false;
    this.currentUser = null;
    this.pendingDestination = null;
    this.notify();

    let tokenToRevoke: string | null = null;
    try {
      tokenToRevoke = await this.secureStore.getItemAsync(SEC_KEY_ACCESS_TOKEN);
    } catch {
      // Ignore read failure during sign-out
    }

    // Revoke server-side session at provider
    if (tokenToRevoke) {
      try {
        if (this.customProvider) {
          await this.customProvider.logout(tokenToRevoke);
        } else {
          await fetch(`${this.supabaseUrl}/auth/v1/logout`, {
            method: 'POST',
            signal: createTimeoutSignal(this.requestTimeoutMs),
            headers: {
              Authorization: `Bearer ${tokenToRevoke}`,
              apikey: this.supabaseAnonKey,
            },
          });
        }
      } catch {
        // Network failure during server revocation is caught safely
      }
    }

    // Explicitly clear secrets from OS secure storage
    try {
      await this.clearStoredCredentials();
    } catch (err) {
      // Mark session as explicitly revoked so restart cannot silently restore it
      try {
        await this.secureStore.setItemAsync(SEC_KEY_SESSION_REVOKED, 'true');
      } catch {
        // secondary store failure
      }
      throw new SecureStorageError(
        'Failed to delete credentials from secure storage during sign-out. Marked as revoked.',
        err
      );
    }
  }

  public logout(): void {
    this.authenticated = false;
    this.currentUser = null;
    this.pendingDestination = null;
    this.notify();
    void this.signOut();
  }

  /**
   * Retrieves quarantined drafts for active user.
   */
  public getQuarantinedDrafts(): QuarantinedDraft[] {
    if (!this.currentUser) return [];
    return this.quarantineManager.getQuarantinedDrafts(this.currentUser.id);
  }

  /**
   * Restores a quarantined draft for the active user.
   */
  public restoreQuarantinedDraft(draftId: string): Record<string, unknown> | null {
    if (!this.currentUser) return null;
    return this.quarantineManager.restoreQuarantinedDraft(this.currentUser.id, draftId);
  }

  /**
   * Dismisses a quarantined draft.
   */
  public dismissQuarantinedDraft(draftId: string): boolean {
    if (!this.currentUser) return false;
    return this.quarantineManager.dismissQuarantinedDraft(this.currentUser.id, draftId);
  }

  /**
   * Synthetic login strictly for test suites and dev review mode.
   */
  public loginSynthetic(user?: Partial<MobileUser>): void {
    this.authenticated = true;
    this.currentUser = {
      id: user?.id || 'usr_synthetic_demo',
      email: user?.email || 'demo@daynori.local',
      name: user?.name || 'Alex Morgan',
      workspaceId: user?.workspaceId ?? null,
    };
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      const idx = this.listeners.indexOf(listener);
      if (idx !== -1) this.listeners.splice(idx, 1);
    };
  }

  public clearListeners(): void {
    this.listeners = [];
  }

  private async persistSession(
    user: MobileUser,
    accessToken: string,
    refreshToken?: string
  ): Promise<void> {
    this.currentUser = user;
    this.authenticated = true;

    await this.secureStore.setItemAsync(SEC_KEY_ACCESS_TOKEN, accessToken);
    if (refreshToken) {
      await this.secureStore.setItemAsync(SEC_KEY_REFRESH_TOKEN, refreshToken);
    }
    await this.secureStore.setItemAsync(SEC_KEY_USER_ID, user.id);
    await this.secureStore.setItemAsync(SEC_KEY_USER_EMAIL, user.email);
    await this.secureStore.setItemAsync(SEC_KEY_USER_NAME, user.name);
    if (user.workspaceId) {
      await this.secureStore.setItemAsync(SEC_KEY_WORKSPACE_ID, user.workspaceId);
    } else {
      await this.secureStore.deleteItemAsync(SEC_KEY_WORKSPACE_ID).catch(() => {});
    }
    await this.secureStore.deleteItemAsync(SEC_KEY_SESSION_REVOKED).catch(() => {});

    this.notify();
  }

  private async clearStoredCredentials(): Promise<void> {
    await this.secureStore.deleteItemAsync(SEC_KEY_ACCESS_TOKEN);
    await this.secureStore.deleteItemAsync(SEC_KEY_REFRESH_TOKEN);
    await this.secureStore.deleteItemAsync(SEC_KEY_USER_ID);
    await this.secureStore.deleteItemAsync(SEC_KEY_USER_EMAIL);
    await this.secureStore.deleteItemAsync(SEC_KEY_USER_NAME);
    await this.secureStore.deleteItemAsync(SEC_KEY_WORKSPACE_ID);
  }

  /** Null means the provider rejected the token. */
  private async fetchProviderUser(accessToken: string): Promise<MobileUser | null> {
    const res = await this.fetchVerdict('/auth/v1/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: this.supabaseAnonKey,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      id: data.id,
      email: data.email,
      name: data.user_metadata?.display_name || data.email.split('@')[0],
      workspaceId: null,
    };
  }

  private async fetchProviderRefresh(
    refreshToken: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const res = await this.fetchVerdict('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: this.supabaseAnonKey,
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) throw new Error('Refresh token rejected');
    const data = await res.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    };
  }

  /** Only an answer about the session itself counts; rate limits and server faults do not. */
  private async fetchVerdict(path: string, init: RequestInit): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(`${this.supabaseUrl}${path}`, {
        ...init,
        signal: createTimeoutSignal(this.requestTimeoutMs),
      });
    } catch (err) {
      throw new ProviderUnreachableError(err);
    }
    if (!res.ok && ![400, 401, 403].includes(res.status)) {
      throw new ProviderUnreachableError(`HTTP ${res.status}`);
    }
    return res;
  }

  private async fetchProviderCodeExchange(
    code: string,
    codeVerifier: string
  ): Promise<{ user: MobileUser; accessToken: string; refreshToken: string }> {
    const res = await fetch(`${this.supabaseUrl}/auth/v1/token?grant_type=pkce`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: this.supabaseAnonKey,
      },
      body: JSON.stringify({
        auth_code: code,
        code_verifier: codeVerifier,
      }),
      signal: createTimeoutSignal(this.requestTimeoutMs),
    });

    if (!res.ok) {
      throw new Error('Authorization code exchange failed');
    }
    const data = await res.json();
    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.user_metadata?.display_name || data.user.email.split('@')[0],
        workspaceId: null,
      },
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    };
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }
}

// Global default instance for mobile app runtime
export const defaultProviderAuthAdapter = new MobileProviderAuthAdapter();
