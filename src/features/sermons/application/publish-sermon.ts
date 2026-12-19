import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { SermonRepository } from '../data/sermon-repository';
import type { SermonResult } from './create-sermon';

export async function publishSermon(
  user: SessionUser | null,
  scope: string | null,
  sermonId: string,
  sermons: SermonRepository,
  now: Date = new Date(),
): Promise<SermonResult> {
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para publicar en este ámbito.' };
  }

  const sermon = await sermons.publish(sermonId, scope, now);
  if (!sermon) return { status: 'notfound', error: 'No se encontró el borrador en este ámbito.' };

  return { status: 'ok', sermon };
}
