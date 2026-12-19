import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { logoExtension, validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import { randomUUID } from 'node:crypto';
import type { PostRepository } from '../data/post-repository';
import { validatePostInput, type Post, type PostInput, type PostWriteData } from '../domain/post';

export type PostResult =
  | { status: 'ok'; post: Post }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface PostDependencies {
  posts: PostRepository;
  storage: FileStorageRepository;
}

export interface UploadedCover {
  key: string;
  mime: string;
  size: number;
}

export async function uploadCover(
  cover: LogoFile | null,
  storage: FileStorageRepository,
): Promise<UploadedCover | null> {
  if (!cover) return null;
  const uploaded = {
    key: `posts/${randomUUID()}.${logoExtension(cover.mime)}`,
    mime: cover.mime,
    size: cover.size,
  };
  await storage.put(uploaded.key, cover.bytes, cover.mime);
  return uploaded;
}

export async function createPost(
  user: SessionUser | null,
  scope: string | null,
  input: PostInput,
  cover: LogoFile | null,
  dependencies: PostDependencies,
): Promise<PostResult> {
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para escribir en este ámbito.' };
  }

  const parsed = validatePostInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const coverError = validateLogo(cover);
  if (coverError) return { status: 'invalid', error: coverError };

  if (await dependencies.posts.findBySlug(parsed.fields.slug, scope)) {
    return { status: 'invalid', error: 'Ya existe un artículo con ese identificador en este ámbito.' };
  }

  const uploaded = await uploadCover(cover, dependencies.storage);
  const data: PostWriteData = {
    ...parsed.fields,
    coverKey: uploaded?.key ?? null,
    coverMime: uploaded?.mime ?? null,
    coverSize: uploaded?.size ?? null,
    sedeId: scope,
    authorId: user!.id,
  };

  try {
    return { status: 'ok', post: await dependencies.posts.create(data) };
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar el artículo. Inténtalo de nuevo.' };
  }
}
