export interface PostAuthOptions {
  getToken: () => string | null;
  setToken: (token: string) => void;
  fetcher?: typeof fetch;
}

const REFUSED = 'CSRF_VALIDATION_FAILED';

/**
 * Posts to an auth route with the current security token. That token ends with a session, whether it
 * ended here, in another tab or on the server, so a refused one is renewed and the request sent once
 * more. Only this site can read the new token, exactly as when the page is reloaded.
 */
export async function postAuth(
  path: string,
  body: unknown,
  { getToken, setToken, fetcher = fetch }: PostAuthOptions
): Promise<Response> {
  const send = () => {
    const token = getToken();
    return fetcher(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { 'x-csrf-token': token } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  };
  const first = await send();
  if (first.status !== 403 || (await errorCode(first.clone())) !== REFUSED) return first;

  const session = await fetcher('/api/auth/session', { headers: { 'Cache-Control': 'no-cache' } });
  const renewed: unknown = await session.json().catch(() => null);
  if (!hasToken(renewed)) return first;
  setToken(renewed.csrfToken);
  return send();
}

/** What to tell a person when an auth route says no. */
export function authErrorMessage(data: unknown, fallback: string): string {
  const error = (data as { error?: { code?: string; message?: string } } | null)?.error;
  if (error?.code === REFUSED)
    return 'Your browser blocked a security check. Allow cookies for this site, reload the page and try again.';
  return error?.message || fallback;
}

async function errorCode(res: Response): Promise<string | undefined> {
  const data = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
  return data?.error?.code;
}

function hasToken(value: unknown): value is { csrfToken: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { csrfToken?: unknown }).csrfToken === 'string'
  );
}
