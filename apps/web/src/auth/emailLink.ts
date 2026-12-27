import { NextResponse } from 'next/server';
import { EmailLinkError, validateCsrfAndOrigin } from './session.js';

interface Schema<T> {
  safeParse(
    input: unknown
  ): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
}

function refuse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** Shared checks for the two pages that emails link to. */
export async function handleEmailLink<T>(
  req: Request,
  schema: Schema<T>,
  action: (body: T) => Promise<void>
): Promise<NextResponse> {
  const csrfCheck = validateCsrfAndOrigin(req);
  if (!csrfCheck.valid)
    return refuse(403, 'CSRF_VALIDATION_FAILED', csrfCheck.error ?? 'CSRF validation failed');

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return refuse(400, 'VALIDATION_FAILED', parsed.error.issues[0]?.message ?? 'Validation error');

  try {
    await action(parsed.data);
    const res = NextResponse.json({ status: 'ok' });
    res.headers.set('Cache-Control', 'private, no-store');
    return res;
  } catch (err) {
    if (err instanceof EmailLinkError) return refuse(410, 'LINK_EXPIRED', err.message);
    const message = err instanceof Error ? err.message : 'Something went wrong';
    return message.includes('unavailable')
      ? refuse(503, 'SERVICE_UNAVAILABLE', message)
      : refuse(400, 'LINK_FAILED', message);
  }
}
