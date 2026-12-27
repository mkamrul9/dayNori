import { useEffect, useState } from 'react';

/**
 * Reads the single-use token from an email link, then takes it out of the address bar and the
 * browser history. It is undefined until the page has loaded, and null when the link has none.
 */
export function useEmailLinkToken(): string | null | undefined {
  const [token, setToken] = useState<string | null>();
  useEffect(() => {
    const found = new URLSearchParams(window.location.search).get('token_hash');
    // React runs effects twice in development; the second run must not lose the token.
    setToken((current) => current ?? found);
    if (found) window.history.replaceState(null, '', window.location.pathname);
  }, []);
  return token;
}
