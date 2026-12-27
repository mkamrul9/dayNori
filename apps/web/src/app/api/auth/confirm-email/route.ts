import { EmailConfirmRequestSchema } from '@daynori/contracts';
import { handleEmailLink } from '../../../../auth/emailLink.js';
import { authProxy } from '../../../../auth/session.js';

export const dynamic = 'force-dynamic';

export function POST(req: Request): Promise<Response> {
  return handleEmailLink(req, EmailConfirmRequestSchema, (body) =>
    authProxy.confirmEmail(body.token)
  );
}
