import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import type { PostRepository } from '../data/post-repository';
import type { Post } from '../domain/post';

export type DeletePostResult =
  | { status: 'ok'; post: Post }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface DeletePostDependencies {
  posts: PostRepository;
  storage: FileStorageRepository;
}

const DELETE_ERROR = 'No se pudo eliminar el artículo. Inténtalo de nuevo.';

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

export async function deletePost(
  user: SessionUser | null,
  scope: string | null,
  postId: string,
  dependencies: DeletePostDependencies,
): Promise<DeletePostResult> {
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para eliminar en este ámbito.' };
  }

  let current: Post | null;
  try {
    current = await dependencies.posts.findById(postId, scope);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!current) return { status: 'notfound', error: 'No se encontró el artículo en este ámbito.' };

  let deleted: Post | null;
  try {
    deleted = await dependencies.posts.delete(postId, scope);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!deleted) return { status: 'notfound', error: 'No se encontró el artículo en este ámbito.' };

  const keysRemoved = await removeKeys(dependencies.storage, [current.coverKey, deleted.coverKey]);
  if (!keysRemoved) return { status: 'invalid', error: DELETE_ERROR };

  return { status: 'ok', post: deleted };
}
