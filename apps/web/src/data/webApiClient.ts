import { createApiClient, type DaynoriApiClient } from '@daynori/api-client';

/**
 * Reads double-submit CSRF cookie value from document.cookie in browser context.
 */
export function getWebCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)daynori_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

export interface WebApiClientOptions {
  token?: string | null;
  csrfToken?: string | null;
  defaultTimeoutMs?: number;
}

/**
 * Creates an authenticated DaynoriApiClient configured for the Next.js BFF proxy (/api).
 * Automatically passes CSRF protection header for mutating requests using double-submit cookies,
 * and passes Authorization bearer token if available in local storage or provided in options.
 */
export const SESSION_ENDED_EVENT = 'daynori:session-ended';

export function createWebApiClient(options?: WebApiClientOptions): DaynoriApiClient {
  const csrfToken = () => options?.csrfToken ?? getWebCsrfToken();
  const client = createApiClient({
    baseUrl: '/api',
    token: () =>
      options?.token ??
      (typeof window !== 'undefined' ? localStorage.getItem('daynori_token') : null),
    csrfToken,
    // An ended session is said out loud once, wherever it is noticed first.
    fetchFn: async (input, init) => {
      const response = await fetch(input, init);
      if (response.status === 401 && typeof window !== 'undefined') {
        window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
      }
      return response;
    },
    defaultTimeoutMs: options?.defaultTimeoutMs ?? 75_000,
  });

  // File bytes also travel through this site, so the browser never needs the API's address.
  const reserve = client.reserveFileUpload.bind(client);
  client.reserveFileUpload = async (...args) => {
    const response = await reserve(...args);
    const uploadUrl = sameSiteTransferUrl(response.data.uploadUrl);
    const token = csrfToken();
    const headers = token
      ? { ...response.data.headers, 'x-csrf-token': token }
      : response.data.headers;
    return { ...response, data: { ...response.data, uploadUrl, headers } };
  };
  const download = client.getFileDownloadCapability.bind(client);
  client.getFileDownloadCapability = async (...args) => {
    const response = await download(...args);
    const downloadUrl = sameSiteTransferUrl(response.data.downloadUrl);
    return { ...response, data: { ...response.data, downloadUrl } };
  };
  return client;
}

/** `https://api.example/v1/storage/…?token=…` becomes `/api/v1/storage/…?token=…`. */
export function sameSiteTransferUrl(capabilityUrl: string): string {
  const url = new URL(capabilityUrl);
  return url.pathname.startsWith('/v1/storage/')
    ? `/api${url.pathname}${url.search}`
    : capabilityUrl;
}
