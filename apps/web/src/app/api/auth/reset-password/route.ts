import { PasswordResetRequestSchema } from '@daynori/contracts';
import { handleEmailLink } from '../../../../auth/emailLink.js';
import { authProxy } from '../../../../auth/session.js';

export const dynamic = 'force-dynamic';

export function POST(req: Request): Promise<Response> {
  return handleEmailLink(req, PasswordResetRequestSchema, (body) =>
    authProxy.resetPassword(body.token, body.newPassword)
  );
}
