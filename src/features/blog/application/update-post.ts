import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { LogoFile } from '@/features/setup/domain/logo';
import { validatePostInput, type PostInput } from '../domain/post';
import { uploadCover, type PostDependencies, type PostResult } from './create-post';

export async function updatePost(
  user: SessionUser | null,
  scope: string | null,
  postId: string,
  input: PostInput,
  cover: LogoFile | null,
  dependencies: PostDependencies,
): Promise<PostResult> {
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para escribir en este ámbito.' };
  }

  const current = await dependencies.posts.findById(postId, scope);
  if (!current) return { status: 'notfound', error: 'No se encontró el artículo en este ámbito.' };

  const parsed = validatePostInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const duplicate = await dependencies.posts.findBySlug(parsed.fields.slug, scope);
  if (duplicate && duplicate.id !== postId) {
    return { status: 'invalid', error: 'Ya existe un artículo con ese identificador en este ámbito.' };
  }

  const uploaded = await uploadCover(cover, dependencies.storage);
  const data = {
    ...parsed.fields,
    coverKey: uploaded?.key ?? current.coverKey,
    coverMime: uploaded?.mime ?? current.coverMime,
    coverSize: uploaded?.size ?? current.coverSize,
    sedeId: scope,
    authorId: current.authorId,
  };

  let updated;
  try {
    updated = await dependencies.posts.update(postId, data, scope);
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar el artículo. Inténtalo de nuevo.' };
  }
  if (!updated) {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'notfound', error: 'No se encontró el artículo en este ámbito.' };
  }

  if (uploaded && current.coverKey && current.coverKey !== uploaded.key) {
    await dependencies.storage.delete(current.coverKey).catch(() => undefined);
  }

  return { status: 'ok', post: updated };
}
