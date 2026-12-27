import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmailLinkError, SupabaseAuthProxy } from './auth/session';

const proxy = () =>
  new SupabaseAuthProxy({ supabaseUrl: 'http://auth.test', supabaseAnonKey: 'public' });

function provider(...replies: [status: number, body: object][]) {
  const calls: { path: string; method: string; body: unknown; bearer: string | null }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({
        path: url.replace('http://auth.test/auth/v1', ''),
        method: init.method ?? 'GET',
        body: init.body ? JSON.parse(String(init.body)) : null,
        bearer: new Headers(init.headers).get('authorization'),
      });
      const [status, body] = replies.shift() ?? [500, {}];
      return new Response(JSON.stringify(body), { status });
    })
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe('links in emails', () => {
  it('confirms an address and leaves nobody signed in', async () => {
    const calls = provider([200, { access_token: 'short' }], [200, {}]);
    await proxy().confirmEmail('abc');
    expect(calls).toEqual([
      { path: '/verify', method: 'POST', body: { type: 'email', token_hash: 'abc' }, bearer: null },
      { path: '/logout', method: 'POST', body: null, bearer: 'Bearer short' },
    ]);
  });

  it('changes the password, then ends every session', async () => {
    const calls = provider([200, { access_token: 'short' }], [200, {}], [200, {}]);
    await proxy().resetPassword('abc', 'a new password');
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /verify',
      'PUT /user',
      'POST /logout',
    ]);
    expect(calls[0]?.body).toEqual({ type: 'recovery', token_hash: 'abc' });
    expect(calls[1]).toMatchObject({
      body: { password: 'a new password' },
      bearer: 'Bearer short',
    });
  });

  it('accepts the password the person already had', async () => {
    provider([200, { access_token: 'short' }], [422, { error_code: 'same_password' }], [200, {}]);
    await expect(proxy().resetPassword('abc', 'the same one')).resolves.toBeUndefined();
  });

  it('knows whether a new account has to wait for an email', async () => {
    provider([200, { id: 'a' }], [200, { access_token: 'now', user: { id: 'b' } }]);
    expect(await proxy().signUp('a@example.test', 'long enough')).toMatchObject({
      user: { id: 'a' },
      requiresVerification: true,
    });
    expect(await proxy().signUp('b@example.test', 'long enough')).toMatchObject({
      user: { id: 'b' },
      requiresVerification: false,
    });
  });

  it('tells an old link apart from a service that is down', async () => {
    provider([403, { error_code: 'otp_expired' }]);
    await expect(proxy().confirmEmail('old')).rejects.toBeInstanceOf(EmailLinkError);
    provider([500, {}]);
    await expect(proxy().confirmEmail('abc')).rejects.toThrow('unavailable');
  });
});
