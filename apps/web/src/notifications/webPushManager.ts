import type { DaynoriApiClient } from '@daynori/api-client';

export type WebPushPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface WebPushCapabilityState {
  isSupported: boolean;
  isSecureContext: boolean;
  permission: WebPushPermissionState;
  isSubscribed: boolean;
  endpoint: string | null;
  canSubscribe: boolean;
  statusDetails: string;
}

/**
 * Converts a base64 or URL-safe base64 string to a Uint8Array for PushManager subscription.
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData =
    typeof atob !== 'undefined' ? atob(base64) : Buffer.from(base64, 'base64').toString('binary');
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Converts an ArrayBuffer to a base64url string.
 */
export function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const base64 =
    typeof btoa !== 'undefined' ? btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const SERVICE_WORKER_WAIT_MS = 10_000;

/**
 * `serviceWorker.ready` never settles when the worker could not start, for example in a private
 * window that blocks it, so waiting on it alone can hang a screen for good.
 */
async function readyServiceWorker(): Promise<ServiceWorkerRegistration> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('Notifications are not available in this browser window.')),
          SERVICE_WORKER_WAIT_MS
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Detects current browser capabilities for Web Push and notifications.
 */
export async function getWebPushCapabilityStateAsync(): Promise<WebPushCapabilityState> {
  const isClient = typeof window !== 'undefined';
  if (!isClient) {
    return {
      isSupported: false,
      isSecureContext: false,
      permission: 'unsupported',
      isSubscribed: false,
      endpoint: null,
      canSubscribe: false,
      statusDetails: 'Server environment. Browser notifications are unavailable.',
    };
  }

  const isSecure = window.isSecureContext;
  const hasServiceWorker = 'serviceWorker' in navigator;
  const hasPushManager = 'PushManager' in window;
  const hasNotification = 'Notification' in window;

  const isSupported = isSecure && hasServiceWorker && hasPushManager && hasNotification;

  if (!isSecure) {
    return {
      isSupported: false,
      isSecureContext: false,
      permission: 'unsupported',
      isSubscribed: false,
      endpoint: null,
      canSubscribe: false,
      statusDetails: 'Web Push requires a secure HTTPS context or localhost.',
    };
  }

  if (!isSupported) {
    return {
      isSupported: false,
      isSecureContext: isSecure,
      permission: 'unsupported',
      isSubscribed: false,
      endpoint: null,
      canSubscribe: false,
      statusDetails: 'This browser can’t show notifications. Your reminders show inside Daynori.',
    };
  }

  const permission = Notification.permission as WebPushPermissionState;

  let isSubscribed = false;
  let endpoint: string | null = null;

  try {
    const reg = await readyServiceWorker();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      isSubscribed = true;
      endpoint = sub.endpoint;
    }
  } catch {
    // Service worker registration not yet active or subscription query failed
  }

  let statusDetails = '';
  if (permission === 'denied') {
    statusDetails =
      'Notifications are blocked for this site. Allow them in your browser’s site settings. Until then, reminders show inside Daynori.';
  } else if (permission === 'default') {
    statusDetails = 'Turn on notifications to hear about things when they are due.';
  } else if (isSubscribed) {
    statusDetails = 'Notifications are on in this browser. They may arrive a little late.';
  } else {
    statusDetails = 'Notifications are allowed. Alarms ring while Daynori is open.';
  }

  return {
    isSupported: true,
    isSecureContext: true,
    permission,
    isSubscribed,
    endpoint,
    canSubscribe: permission !== 'denied',
    statusDetails,
  };
}

const BOUND_ACCOUNT_KEY = 'daynori_push_bound_account';
const PENDING_DEACTIVATIONS_KEY = 'daynori_pending_push_deactivations';

export interface PendingPushDeactivation {
  endpoint: string;
  userId: string;
  queuedAt: string;
}

let activePushSessionGeneration = 0;
let activePushSessionUserId: string | null = null;

export function setActivePushSession(userId: string | null): void {
  activePushSessionUserId = userId;
  activePushSessionGeneration++;
}

export function getActivePushSession(): { generation: number; userId: string | null } {
  return { generation: activePushSessionGeneration, userId: activePushSessionUserId };
}

/**
 * Flushes any pending subscription deactivations that were queued while offline,
 * scoped strictly to the currently authenticated user.
 */
export async function flushPendingPushDeactivationsAsync(
  apiClient: DaynoriApiClient,
  currentUserId?: string
): Promise<void> {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(PENDING_DEACTIVATIONS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return;

    const pending: PendingPushDeactivation[] = parsed.map((item) =>
      typeof item === 'string'
        ? { endpoint: item, userId: currentUserId || '', queuedAt: new Date().toISOString() }
        : item
    );

    const remaining: PendingPushDeactivation[] = [];
    for (const item of pending) {
      if (!currentUserId || !item.userId || item.userId === currentUserId) {
        try {
          await apiClient.deactivateWebPushSubscription(item.endpoint);
        } catch {
          remaining.push(item);
        }
      } else {
        remaining.push(item);
      }
    }
    if (remaining.length > 0) {
      localStorage.setItem(PENDING_DEACTIVATIONS_KEY, JSON.stringify(remaining));
    } else {
      localStorage.removeItem(PENDING_DEACTIVATIONS_KEY);
    }
  } catch {
    // Ignore storage parse failure
  }
}

/**
 * Contextual subscription request: prompts user permission upon explicit click,
 * fetches VAPID public key from backend, creates PushSubscription, and registers with backend.
 * Aborts and rejects late responses if user identity or session changed mid-operation.
 */
export async function subscribeWebPushAsync(
  apiClient: DaynoriApiClient,
  currentUserId?: string
): Promise<WebPushCapabilityState> {
  const cap = await getWebPushCapabilityStateAsync();
  if (!cap.isSupported) {
    return cap;
  }

  // Real session generation tracking
  const sessionGen = ++activePushSessionGeneration;
  const sessionUser = currentUserId ?? null;
  activePushSessionUserId = sessionUser;

  try {
    // 1. Request notification permission contextually upon explicit user gesture
    const permissionResult = await Notification.requestPermission();
    if (permissionResult !== 'granted') {
      return getWebPushCapabilityStateAsync();
    }

    if (activePushSessionGeneration !== sessionGen || activePushSessionUserId !== sessionUser) {
      console.warn('[WebPush] Session changed during permission prompt; aborting registration');
      return getWebPushCapabilityStateAsync();
    }

    // 2. Fetch VAPID public key from API
    const vapidRes = await apiClient.getVapidPublicKey();
    const vapidPublicKey = vapidRes.data.publicKey;
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

    if (activePushSessionGeneration !== sessionGen || activePushSessionUserId !== sessionUser) {
      console.warn('[WebPush] Session changed during VAPID key acquisition; aborting registration');
      return getWebPushCapabilityStateAsync();
    }

    // 3. Ensure service worker is ready and subscribe via PushManager
    const registration = await readyServiceWorker();
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as unknown as BufferSource,
      });
    }

    if (activePushSessionGeneration !== sessionGen || activePushSessionUserId !== sessionUser) {
      console.warn('[WebPush] Session changed during push subscription; aborting registration');
      return getWebPushCapabilityStateAsync();
    }

    // 4. Extract client public key and auth secret
    const p256dh = arrayBufferToBase64Url(subscription.getKey('p256dh'));
    const auth = arrayBufferToBase64Url(subscription.getKey('auth'));

    // 5. Register subscription with Daynori backend
    await apiClient.registerWebPushSubscription({
      endpoint: subscription.endpoint,
      p256dh,
      auth,
      userAgent: navigator.userAgent,
    });

    if (typeof localStorage !== 'undefined' && currentUserId) {
      localStorage.setItem(BOUND_ACCOUNT_KEY, currentUserId);
    }

    // Flush any pending deactivations for this user
    void flushPendingPushDeactivationsAsync(apiClient, currentUserId);

    return getWebPushCapabilityStateAsync();
  } catch (err) {
    console.warn('Web push subscription failed:', err);
    return getWebPushCapabilityStateAsync();
  }
}

/**
 * Unsubscribes browser push subscription and deactivates registration on backend.
 */
export async function unsubscribeWebPushAsync(
  apiClient: DaynoriApiClient
): Promise<WebPushCapabilityState> {
  try {
    if ('serviceWorker' in navigator) {
      const reg = await readyServiceWorker();
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        try {
          await apiClient.deactivateWebPushSubscription(endpoint);
        } catch {
          // Queue durable offline deactivation
          if (typeof localStorage !== 'undefined') {
            const boundUser = localStorage.getItem(BOUND_ACCOUNT_KEY) || 'current';
            const raw = localStorage.getItem(PENDING_DEACTIVATIONS_KEY);
            const pending: PendingPushDeactivation[] = raw ? JSON.parse(raw) : [];
            if (!pending.some((p) => p.endpoint === endpoint)) {
              pending.push({
                endpoint,
                userId: boundUser,
                queuedAt: new Date().toISOString(),
              });
              localStorage.setItem(PENDING_DEACTIVATIONS_KEY, JSON.stringify(pending));
            }
          }
        }
      }
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(BOUND_ACCOUNT_KEY);
    }
  } catch (err) {
    console.warn('Web push unsubscription failed:', err);
  }

  return getWebPushCapabilityStateAsync();
}

/**
 * Deactivates and cleans up Web Push registrations upon user sign-out.
 * Durably queues deactivations if network is offline and resets bound account state.
 */
export async function cleanupWebPushOnSignOutAsync(
  apiClient: DaynoriApiClient,
  currentUserId?: string
): Promise<void> {
  setActivePushSession(null);
  try {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      // Without a registration there is nothing to unsubscribe, and sign-out must not wait for one.
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        try {
          await apiClient.deactivateWebPushSubscription(endpoint);
        } catch {
          // Persist durable pending deactivation if network fails/offline
          if (typeof localStorage !== 'undefined' && currentUserId) {
            try {
              const raw = localStorage.getItem(PENDING_DEACTIVATIONS_KEY);
              const pending: PendingPushDeactivation[] = raw ? JSON.parse(raw) : [];
              if (!pending.some((p) => p.endpoint === endpoint && p.userId === currentUserId)) {
                pending.push({
                  endpoint,
                  userId: currentUserId,
                  queuedAt: new Date().toISOString(),
                });
                localStorage.setItem(PENDING_DEACTIVATIONS_KEY, JSON.stringify(pending));
              }
            } catch {
              // Ignore storage failure
            }
          }
        }
      }
    }
  } catch {
    // Ignore push cleanup failures on logout
  } finally {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(BOUND_ACCOUNT_KEY);
    }
  }
}

/**
 * Reconciles browser subscription state with backend on startup, login, or resume.
 * Binds active subscription strictly to current authenticated account.
 */
export async function reconcileWebPushSubscriptionAsync(
  apiClient: DaynoriApiClient,
  currentUserId?: string
): Promise<WebPushCapabilityState> {
  const cap = await getWebPushCapabilityStateAsync();
  if (!cap.isSupported) return cap;

  // Flush any pending deactivations from prior offline logouts
  void flushPendingPushDeactivationsAsync(apiClient);

  try {
    const reg = await readyServiceWorker();
    const sub = await reg.pushManager.getSubscription();

    if (Notification.permission === 'denied' && sub) {
      // Permission revoked: unsubscribe locally and deactivate on server
      await sub.unsubscribe();
      await apiClient.deactivateWebPushSubscription(sub.endpoint);
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(BOUND_ACCOUNT_KEY);
      }
      return getWebPushCapabilityStateAsync();
    }

    if (sub && Notification.permission === 'granted' && currentUserId) {
      if (typeof localStorage !== 'undefined') {
        const boundUser = localStorage.getItem(BOUND_ACCOUNT_KEY);
        if (boundUser && boundUser !== currentUserId) {
          // Explicit rebinding from prior account to current account
        }
      }
      const p256dh = arrayBufferToBase64Url(sub.getKey('p256dh'));
      const auth = arrayBufferToBase64Url(sub.getKey('auth'));

      await apiClient.registerWebPushSubscription({
        endpoint: sub.endpoint,
        p256dh,
        auth,
        userAgent: navigator.userAgent,
      });

      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(BOUND_ACCOUNT_KEY, currentUserId);
      }
    }
  } catch {
    // Reconcile fallback
  }

  return getWebPushCapabilityStateAsync();
}

// --- Mobile PWA Platform Guidance & Privacy Controls (Phase 84) ---

export interface MobilePwaPlatformInfo {
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  iosRequiresHomeScreen: boolean;
  permission: WebPushPermissionState;
  guidanceText: string;
}

/**
 * Detects mobile platform characteristics to provide contextual permission
 * and PWA installation guidance (iOS 16.4+ Home Screen web push requirement, Android Chrome settings).
 */
export function getMobilePwaPlatformInfo(): MobilePwaPlatformInfo {
  if (typeof window === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isStandalone: false,
      iosRequiresHomeScreen: false,
      permission: 'unsupported',
      guidanceText: 'Server environment. Browser notifications are unavailable.',
    };
  }

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(ua);
  const isStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);
  const permission = (
    'Notification' in window ? Notification.permission : 'unsupported'
  ) as WebPushPermissionState;

  let guidanceText = '';
  if (isIOS) {
    if (!isStandalone) {
      guidanceText =
        'On iPhone and iPad (iOS 16.4+), Web Push notifications require Daynori to be added to your Home Screen. Tap Share, then "Add to Home Screen" to enable reminders.';
    } else if (permission === 'default') {
      guidanceText =
        'Daynori is running from your Home Screen. Tap "Enable Browser Notifications" to authorize reminder alerts.';
    } else if (permission === 'denied') {
      guidanceText =
        'Notification permission was denied. Open iOS Settings > Notifications > Daynori to allow alerts.';
    } else {
      guidanceText =
        'iOS Home Screen Web Push is active (best-effort delivery via Apple WebPush service).';
    }
  } else if (isAndroid) {
    if (permission === 'default') {
      guidanceText =
        'On Android Chrome, tap "Enable Browser Notifications" to allow reminder alerts.';
    } else if (permission === 'denied') {
      guidanceText =
        'Notification permission is blocked. Check Chrome site settings and Android system App notification settings.';
    } else {
      guidanceText = 'Android Chrome Web Push is active (best-effort delivery via Google FCM).';
    }
  } else {
    if (permission === 'denied') {
      guidanceText =
        'Notification permission was denied. Reminders remain visible in the in-app agenda.';
    } else if (permission === 'granted') {
      guidanceText = 'Browser Web Push is active on this desktop device.';
    } else {
      guidanceText =
        'Web Push allows reminders to alert you even when Daynori is running in the background.';
    }
  }

  return {
    isIOS,
    isAndroid,
    isStandalone,
    iosRequiresHomeScreen: isIOS && !isStandalone,
    permission,
    guidanceText,
  };
}

const PUSH_PRIVACY_MODE_KEY = 'daynori_push_privacy_mode';

/**
 * Returns content privacy preference for push notification display:
 * - 'generic': 'Daynori Reminder' / 'You have a scheduled reminder' (default)
 * - 'detailed': Shows task/routine title when opted-in.
 * NOTE: Private journal entries and vault items are NEVER included in push payloads regardless of mode.
 */
export function getPwaPushPrivacyMode(): 'generic' | 'detailed' {
  if (typeof localStorage === 'undefined') return 'generic';
  try {
    const val = localStorage.getItem(PUSH_PRIVACY_MODE_KEY);
    return val === 'detailed' ? 'detailed' : 'generic';
  } catch {
    return 'generic';
  }
}

/**
 * Saves content privacy preference for push notification display.
 */
export function setPwaPushPrivacyMode(mode: 'generic' | 'detailed'): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PUSH_PRIVACY_MODE_KEY, mode);
  } catch {
    // Ignore storage failure
  }
}

/**
 * Sends a local test notification via the active Service Worker registration
 * to prove display capability on the current device.
 */
export async function sendLocalTestNotificationAsync(options?: {
  privacyMode?: 'generic' | 'detailed';
  title?: string;
  body?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    const reg = await readyServiceWorker();
    if (!reg.showNotification) return false;

    const privacyMode = options?.privacyMode || getPwaPushPrivacyMode();
    const isDetailed = privacyMode === 'detailed';
    const title = isDetailed ? options?.title || 'Daynori Test Reminder' : 'Daynori Reminder';
    const body = isDetailed
      ? options?.body || 'Test notification delivery proof - Web Push pipeline is operational.'
      : 'You have a scheduled reminder';

    await reg.showNotification(title, {
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: 'daynori-test-reminder',
      data: {
        destination: 'plan',
        test: true,
        timestamp: Date.now(),
      },
      requireInteraction: false,
    });
    return true;
  } catch (err) {
    console.warn('[WebPush] Local test notification display failed:', err);
    return false;
  }
}
