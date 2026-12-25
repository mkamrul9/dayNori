import type { LocalRepositoryPort } from './ports.js';

type TitleSource = Pick<
  LocalRepositoryPort,
  'getItemHeader' | 'getTask' | 'getRoutine' | 'getCalendarEvent'
>;

/**
 * The name a person knows a record by. A header created on this device carries it, but one
 * downloaded from the account does not, so the record itself is the fallback.
 */
export async function readItemTitle(
  repository: TitleSource,
  workspaceId: string,
  id: string
): Promise<string | null> {
  const header = await repository.getItemHeader(workspaceId, id);
  if (!header) return null;
  if (header.title) return header.title;
  switch (header.kind) {
    case 'task':
      return (await repository.getTask(workspaceId, id))?.title ?? null;
    case 'routine':
      return (await repository.getRoutine(workspaceId, id))?.title ?? null;
    case 'calendar_event':
      return (await repository.getCalendarEvent(workspaceId, id))?.title ?? null;
    default:
      return header.name ?? null;
  }
}
