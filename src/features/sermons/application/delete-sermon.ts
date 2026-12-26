import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import type { Sermon } from '../domain/sermon';
import type { SermonRepository } from '../data/sermon-repository';

export type DeleteSermonResult =
  | { status: 'ok'; sermon: Sermon }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface DeleteSermonDependencies {
  sermons: SermonRepository;
  storage: FileStorageRepository;
}

const DELETE_ERROR = 'No se pudo eliminar la prédica. Inténtalo de nuevo.';

async function removeKeys(storage: FileStorageRepository, keys: readonly (string | null)[]) {
  const unique = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  let failed = false;
  for (const key of unique) {
    try {
      await storage.delete(key);
    } catch {
      failed = true;
    }
  }
  return !failed;
}

export async function deleteSermon(
  user: SessionUser | null,
  scope: string | null,
  sermonId: string,
  dependencies: DeleteSermonDependencies,
): Promise<DeleteSermonResult> {
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para eliminar en este ámbito.' };
  }

  let current: Sermon | null;
  try {
    current = await dependencies.sermons.findById(sermonId, scope);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!current) return { status: 'notfound', error: 'No se encontró la prédica en este ámbito.' };

  let deleted: Sermon | null;
  try {
    deleted = await dependencies.sermons.delete(sermonId, scope);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!deleted) return { status: 'notfound', error: 'No se encontró la prédica en este ámbito.' };

  const keysRemoved = await removeKeys(dependencies.storage, [
    current.coverKey,
    deleted.coverKey,
    current.audioKey,
    deleted.audioKey,
  ]);
  if (!keysRemoved) return { status: 'invalid', error: DELETE_ERROR };

  return { status: 'ok', sermon: deleted };
}
