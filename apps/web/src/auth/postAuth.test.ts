import { describe, expect, it, vi } from 'vitest';
import { authErrorMessage, postAuth } from './postAuth';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const refused = () => json({ error: { code: 'CSRF_VALIDATION_FAILED', message: 'CSRF…' } }, 403);

function setup(...answers: Response[]) {
  let token: string | null = 'old';
  const sent: Array<{ path: string; token: string | null }> = [];
  const fetcher = vi.fn(async (path: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ path: String(path), token: new Headers(init?.headers).get('x-csrf-token') });
    return answers.shift()!;
  });
  const post = () =>
    postAuth(
      '/api/auth/sign-in',
      { email: 'a@example.test' },
      { getToken: () => token, setToken: (next) => (token = next), fetcher }
    );
  return { post, sent, token: () => token };
}

describe('postAuth', () => {
  it('renews an ended token and signs in on the second try', async () => {
    const t = setup(refused(), json({ csrfToken: 'new' }), json({ user: {} }));
    expect((await t.post()).status).toBe(200);
    expect(t.sent).toEqual([
      { path: '/api/auth/sign-in', token: 'old' },
      { path: '/api/auth/session', token: null },
      { path: '/api/auth/sign-in', token: 'new' },
    ]);
    expect(t.token()).toBe('new');
  });

  it('never repeats a wrong password, or a second refusal', async () => {
    const wrong = setup(json({ error: { code: 'AUTHENTICATION_FAILED' } }, 401));
    expect((await wrong.post()).status).toBe(401);
    expect(wrong.sent).toHaveLength(1);

    const blocked = setup(refused(), json({ csrfToken: 'new' }), refused());
    const res = await blocked.post();
    expect(blocked.sent).toHaveLength(3);
    expect(authErrorMessage(await res.json(), 'x')).toMatch(/Allow cookies for this site/);
  });

  it('returns the refusal when no new token can be had', async () => {
    const t = setup(refused(), new Response('waking up', { status: 502 }));
    expect((await t.post()).status).toBe(403);
    expect(t.sent).toHaveLength(2);
  });
});
