import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { generateCsrfToken, verifyCsrfToken, type SignUpResponse } from '@daynori/contracts';
import { RefreshAuthError } from './refreshErrors.js';

export const ACCESS_COOKIE_NAME = 'daynori_access_token';
export const REFRESH_COOKIE_NAME = 'daynori_refresh_token';
export const CSRF_COOKIE_NAME = 'daynori_csrf_token';
export const PKCE_VERIFIER_COOKIE_NAME = 'daynori_pkce_verifier';
export const FLOW_COOKIE_NAME = PKCE_VERIFIER_COOKIE_NAME;

// 15 minutes for access tokens, 30 days for refresh tokens
export const ACCESS_TOKEN_MAX_AGE = 15 * 60;
export const REFRESH_TOKEN_MAX_AGE = 30 * 24 * 60 * 60;
export const CSRF_TOKEN_MAX_AGE = 30 * 24 * 60 * 60;
export const FLOW_COOKIE_MAX_AGE = 10 * 60; // 10 minutes for auth flow callbacks

export interface AuthFlowState {
  state: string;
  codeVerifier: string;
  type: 'signup' | 'signin' | 'recovery';
  expiresAt: number;
}

/**
 * Initiates an authentication flow with a cryptographically secure PKCE challenge
 * and anti-replay/CSRF state binding.
 */
export function initiateWebAuthFlow(type: 'signup' | 'signin' | 'recovery' = 'signin'): {
  flow: AuthFlowState;
  serializedCookie: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
} {
  const state = crypto.randomUUID();
  const rawBytes = new Uint8Array(48);
  crypto.getRandomValues(rawBytes);
  const codeVerifier = Buffer.from(rawBytes).toString('base64url');

  // SHA-256 base64url challenge
  const hash = createHash('sha256').update(codeVerifier).digest('base64url');

  const flow: AuthFlowState = {
    state,
    codeVerifier,
    type,
    expiresAt: Date.now() + FLOW_COOKIE_MAX_AGE * 1000,
  };

  return {
    flow,
    serializedCookie: JSON.stringify(flow),
    state,
    codeChallenge: hash,
    codeChallengeMethod: 'S256',
  };
}

export const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://app.daynori.com',
  'https://daynori.app',
];

/**
 * Validates whether an incoming Origin or Referer header belongs to an authorized client origin.
 * In development and automated test environments, allows loopback hostnames (localhost, 127.0.0.1)
 * on arbitrary test ports.
 */
export function isAllowedOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (ALLOWED_ORIGINS.includes(parsed.origin)) {
      return true;
    }
    // Deployment origins are operator configuration, never inferred from an untrusted Host header.
    const configured = process.env['DAYNORI_WEB_ORIGIN'];
    if (configured) {
      const target = new URL(configured);
      if (
        target.protocol === 'https:' &&
        !target.username &&
        !target.password &&
        target.pathname === '/' &&
        !target.search &&
        !target.hash &&
        target.origin === parsed.origin
      )
        return true;
    }
    // Allow loopback hostnames in non-production or test runs
    if (
      process.env.NODE_ENV !== 'production' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      if (
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      ) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  path: string;
  maxAge?: number;
}

export function getCookieOptions(maxAge?: number, httpOnly = true): CookieOptions {
  return {
    httpOnly,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}

/**
 * Parses cookie string from Request header.
 */
export function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  cookieHeader.split(';').forEach((part) => {
    const [key, ...vals] = part.trim().split('=');
    if (key) {
      result[key] = decodeURIComponent(vals.join('='));
    }
  });
  return result;
}

/**
 * Validates CSRF double-submit token and Origin/Referer headers for mutating Route Handlers.
 */
export function validateCsrfAndOrigin(req: Request): { valid: boolean; error?: string } {
  const origin = req.headers.get('origin') || req.headers.get('referer');

  if (origin) {
    if (!isAllowedOrigin(origin)) {
      return { valid: false, error: 'Forbidden origin' };
    }
  }

  // Double-submit CSRF token check
  const cookieMap = parseCookies(req.headers.get('cookie'));
  const csrfCookie = cookieMap[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers.get('x-csrf-token') || req.headers.get('x-xsrf-token');

  if (!csrfCookie || !csrfHeader || !verifyCsrfToken(csrfCookie, csrfHeader)) {
    return { valid: false, error: 'CSRF token mismatch or missing' };
  }

  return { valid: true };
}

/**
 * Sets secure session cookies on a NextResponse.
 */
export function setSessionCookies(
  res: NextResponse,
  accessToken: string,
  refreshToken?: string,
  existingCsrf?: string
): string {
  res.cookies.set(ACCESS_COOKIE_NAME, accessToken, getCookieOptions(ACCESS_TOKEN_MAX_AGE, true));

  if (refreshToken) {
    res.cookies.set(
      REFRESH_COOKIE_NAME,
      refreshToken,
      getCookieOptions(REFRESH_TOKEN_MAX_AGE, true)
    );
  }

  const csrfToken = existingCsrf || generateCsrfToken();
  res.cookies.set(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(CSRF_TOKEN_MAX_AGE, false));

  return csrfToken;
}

/**
 * Ends the session on a NextResponse. The CSRF token ends with it, so a new one takes its place: the
 * returned token is the only one the next sign-in accepts and must reach the page.
 */
export function clearSessionCookies(res: NextResponse): string {
  res.cookies.set(ACCESS_COOKIE_NAME, '', getCookieOptions(0, true));
  res.cookies.set(REFRESH_COOKIE_NAME, '', getCookieOptions(0, true));
  const csrfToken = generateCsrfToken();
  res.cookies.set(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(CSRF_TOKEN_MAX_AGE, false));
  return csrfToken;
}

/**
 * Helper to ensure a CSRF cookie exists on a response.
 */
export function ensureCsrfCookie(req: Request | undefined, res: NextResponse): string {
  const cookieMap = parseCookies(req ? req.headers.get('cookie') : null);
  let csrfToken = cookieMap[CSRF_COOKIE_NAME];
  if (!csrfToken) {
    csrfToken = generateCsrfToken();
    res.cookies.set(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(CSRF_TOKEN_MAX_AGE, false));
  }
  return csrfToken;
}

export interface WebUser {
  id: string;
  email: string;
  displayName?: string;
}

export interface WebAuthClientContract {
  signUp(email: string, password: string, displayName?: string): Promise<SignUpResponse>;
  signIn(
    email: string,
    password: string
  ): Promise<{ user: WebUser; accessToken: string; refreshToken: string }>;
  refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }>;
  recoverPassword(email: string): Promise<{ message: string }>;
  confirmEmail(token: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<void>;
  verifySession(token?: string): Promise<WebUser | null>;
  logout(accessToken?: string): Promise<void>;
  exchangeCodeForSession(
    code: string,
    codeVerifier: string
  ): Promise<{ user: WebUser; accessToken: string; refreshToken: string }>;
}

/** The link in an email was used before, is too old, or was cut short. */
export class EmailLinkError extends Error {
  constructor() {
    super('This link has expired or was already used.');
    this.name = 'EmailLinkError';
  }
}

/**
 * Sign-up and password requests answer only after the email has been handed to the mail service.
 * Giving up sooner would report a failure for an email that still arrives.
 */
const MAIL_TIMEOUT_MS = 20_000;

function createTimeoutSignal(ms: number): AbortSignal {
  const anySignal = AbortSignal as unknown as { timeout?: (m: number) => AbortSignal };
  if (typeof anySignal.timeout === 'function') {
    return anySignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

/**
 * Provider client for Supabase Auth service.
 * In normal application runtime, communicates directly with Supabase GoTrue over HTTP.
 * Fails safely on outages and invalid credentials without fabricating tokens or users.
 * Test doubles can be explicitly injected via constructor for unit testing.
 */
export class SupabaseAuthProxy implements WebAuthClientContract {
  private supabaseUrl: string;
  private supabaseAnonKey: string;
  private testClient: WebAuthClientContract | null = null;
  private timeoutMs: number;

  constructor(options?: {
    supabaseUrl?: string;
    supabaseAnonKey?: string;
    testClient?: WebAuthClientContract;
    timeoutMs?: number;
  }) {
    this.supabaseUrl =
      options?.supabaseUrl || process.env['SUPABASE_AUTH_URL'] || 'http://127.0.0.1:54321';
    this.supabaseAnonKey =
      options?.supabaseAnonKey || process.env['SUPABASE_ANON_KEY'] || 'test-anon-key';
    this.testClient = options?.testClient || null;
    this.timeoutMs = options?.timeoutMs || 4000;
  }

  public setTestClient(client: WebAuthClientContract | null): void {
    if (process.env['NODE_ENV'] !== 'test') {
      throw new Error('Test client injection is forbidden in non-test runtime');
    }
    this.testClient = client;
  }

  async signUp(email: string, password: string, displayName?: string): Promise<SignUpResponse> {
    if (this.testClient) {
      return this.testClient.signUp(email, password, displayName);
    }

    const normalizedEmail = email.toLowerCase().trim();

    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          data: { display_name: displayName },
        }),
        signal: createTimeoutSignal(MAIL_TIMEOUT_MS),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        // The service hands out a session at once only when it does not ask for confirmation.
        const requiresVerification = typeof data.access_token !== 'string';
        return {
          user: { id: data.id || data.user?.id, email: normalizedEmail },
          requiresVerification,
          message: requiresVerification
            ? 'Please check your email to verify your account.'
            : 'Your account is ready.',
        };
      }

      throw new Error(data.msg || data.message || data.error_description || 'Registration failed');
    } catch (err) {
      if (err instanceof Error && err.message !== 'Registration failed') {
        throw err;
      }
      throw new Error('Authentication service unavailable');
    }
  }

  async signIn(
    email: string,
    password: string
  ): Promise<{
    user: WebUser;
    accessToken: string;
    refreshToken: string;
  }> {
    if (this.testClient) {
      return this.testClient.signIn(email, password);
    }

    const normalizedEmail = email.toLowerCase().trim();

    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify({ email: normalizedEmail, password }),
        signal: createTimeoutSignal(this.timeoutMs),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.access_token) {
        return {
          user: {
            id: data.user.id,
            email: data.user.email,
            displayName: data.user.user_metadata?.display_name,
          },
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
        };
      }

      throw new Error(data.msg || data.error_description || 'Invalid email or password');
    } catch (err) {
      if (err instanceof Error && err.message !== 'Invalid email or password') {
        throw err;
      }
      throw new Error('Authentication service unavailable');
    }
  }

  async refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    if (this.testClient) {
      return this.testClient.refresh(refreshToken);
    }

    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
        signal: createTimeoutSignal(this.timeoutMs),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.access_token) {
        return {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
        };
      }

      const detail =
        (typeof data.msg === 'string' && data.msg) ||
        (typeof data.error_description === 'string' && data.error_description) ||
        'Invalid or expired refresh token';

      // Definitive IdP rejection — cookies may be cleared by callers.
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new RefreshAuthError('invalid_refresh', detail);
      }

      // 5xx / unexpected — keep cookies; free-server wake must not log users out.
      throw new RefreshAuthError('unavailable', 'Authentication service unavailable');
    } catch (err) {
      if (err instanceof RefreshAuthError) throw err;
      throw new RefreshAuthError('unavailable', 'Authentication service unavailable');
    }
  }

  async recoverPassword(email: string): Promise<{ message: string }> {
    if (this.testClient) {
      return this.testClient.recoverPassword(email);
    }

    const normalizedEmail = email.toLowerCase().trim();

    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/recover`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify({ email: normalizedEmail }),
        signal: createTimeoutSignal(MAIL_TIMEOUT_MS),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.msg || data.message || 'Password recovery request failed');
      }
    } catch (err) {
      if (err instanceof Error && err.message !== 'Password recovery request failed') {
        throw err;
      }
      throw new Error('Authentication service unavailable');
    }

    return {
      message:
        'If that email address is registered, password recovery instructions have been sent.',
    };
  }

  /** Trades the single-use token from an email for a short session. */
  private async redeemEmailToken(type: 'email' | 'recovery', token: string): Promise<string> {
    const res = await this.callProvider('/auth/v1/verify', 'POST', { type, token_hash: token });
    if (res.status >= 500 || res.status === 429)
      throw new Error('Authentication service unavailable');
    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data.access_token !== 'string') throw new EmailLinkError();
    return data.access_token;
  }

  private async callProvider(
    path: string,
    method: 'POST' | 'PUT',
    body: Record<string, string>,
    accessToken?: string
  ): Promise<Response> {
    try {
      return await fetch(`${this.supabaseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(body),
        signal: createTimeoutSignal(this.timeoutMs),
      });
    } catch {
      throw new Error('Authentication service unavailable');
    }
  }

  /**
   * Confirms the address only. Nobody is signed in by a link, so a link someone else sent cannot
   * put a person into the sender's account.
   */
  async confirmEmail(token: string): Promise<void> {
    if (this.testClient) return this.testClient.confirmEmail(token);
    await this.logout(await this.redeemEmailToken('email', token));
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    if (this.testClient) return this.testClient.resetPassword(token, newPassword);
    const accessToken = await this.redeemEmailToken('recovery', token);
    const res = await this.callProvider(
      '/auth/v1/user',
      'PUT',
      { password: newPassword },
      accessToken
    );
    const data = res.ok ? {} : await res.json().catch(() => ({}));
    // Ends every session, so whoever knew the old password is signed out too.
    await this.logout(accessToken);
    if (res.ok || data.error_code === 'same_password') return;
    throw new Error(
      data.error_code === 'weak_password'
        ? 'That password is too easy to guess. Ask for a new link and choose a longer one.'
        : 'The password could not be changed. Ask for a new link and try again.'
    );
  }

  async verifySession(token?: string): Promise<WebUser | null> {
    if (!token) return null;

    if (this.testClient) {
      return this.testClient.verifySession(token);
    }

    try {
      const res = await fetch(`${this.supabaseUrl}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: this.supabaseAnonKey,
        },
        signal: createTimeoutSignal(this.timeoutMs),
      });

      if (!res.ok) {
        return null;
      }

      const data = await res.json();
      if (!data.id) return null;

      return {
        id: data.id,
        email: data.email,
        displayName: data.user_metadata?.display_name,
      };
    } catch {
      return null;
    }
  }

  async logout(accessToken?: string): Promise<void> {
    if (!accessToken) return;

    if (this.testClient) {
      return this.testClient.logout(accessToken);
    }

    try {
      await fetch(`${this.supabaseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          apikey: this.supabaseAnonKey,
        },
        signal: createTimeoutSignal(this.timeoutMs),
      });
    } catch {
      // Catch network errors safely during logout
    }
  }

  async exchangeCodeForSession(
    code: string,
    codeVerifier: string
  ): Promise<{ user: WebUser; accessToken: string; refreshToken: string }> {
    if (!codeVerifier) {
      throw new Error('Missing required PKCE code verifier for authorization code exchange');
    }

    if (this.testClient) {
      return this.testClient.exchangeCodeForSession(code, codeVerifier);
    }

    try {
      const body: Record<string, string> = {
        auth_code: code,
        code_verifier: codeVerifier,
      };

      const res = await fetch(`${this.supabaseUrl}/auth/v1/token?grant_type=pkce`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.supabaseAnonKey,
        },
        body: JSON.stringify(body),
        signal: createTimeoutSignal(this.timeoutMs),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.access_token) {
        return {
          user: {
            id: data.user.id,
            email: data.user.email,
            displayName: data.user.user_metadata?.display_name,
          },
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
        };
      }

      throw new Error(data.msg || data.error_description || 'Authorization code exchange failed');
    } catch (err) {
      if (err instanceof Error && err.message !== 'Authorization code exchange failed') {
        throw err;
      }
      throw new Error('Authentication service unavailable');
    }
  }
}

export const authProxy = new SupabaseAuthProxy();
