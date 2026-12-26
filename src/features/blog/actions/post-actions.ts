'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import type { LogoFile } from '@/features/setup/domain/logo';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidateCmsLayouts } from '@/lib/cache/revalidate-cms';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { deletePost } from '../application/delete-post';
import { createPost } from '../application/create-post';
import { publishPost } from '../application/publish-post';
import { updatePost } from '../application/update-post';
import { PrismaPostRepository } from '../data/post-repository';

export interface PostActionState {
  error: string | null;
  success: string | null;
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

async function readCover(formData: FormData): Promise<LogoFile | null> {
  const value = formData.get('cover');
  if (!(value instanceof File) || value.size === 0) return null;
  return {
    fileName: value.name,
    mime: value.type,
    size: value.size,
    bytes: new Uint8Array(await value.arrayBuffer()),
  };
}

async function context() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  const resolution = await resolveScopeFromRequest();
  return { user, scope: scopeSedeId(resolution.scope) };
}

function dependencies() {
  return {
    posts: new PrismaPostRepository(),
    storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
  };
}

function toState(result: { status: string; error?: string }): PostActionState {
  return result.status === 'ok'
    ? { error: null, success: 'Artículo guardado.' }
    : { error: result.error ?? 'No se pudo guardar.', success: null };
}

export async function createPostAction(
  _previous: PostActionState,
  formData: FormData,
): Promise<PostActionState> {
  const { user, scope } = await context();
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return { error: 'No tienes permiso para escribir en este ámbito.', success: null };
  }

  const result = await createPost(
    user,
    scope,
    {
      title: text(formData, 'title'),
      slug: text(formData, 'slug'),
      excerpt: text(formData, 'excerpt'),
      body: text(formData, 'body'),
    },
    await readCover(formData),
    dependencies(),
  );

  if (result.status === 'ok') revalidatePath('/admin/blog');
  return toState(result);
}

export async function updatePostAction(
  _previous: PostActionState,
  formData: FormData,
): Promise<PostActionState> {
  const { user, scope } = await context();
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return { error: 'No tienes permiso para escribir en este ámbito.', success: null };
  }

  const result = await updatePost(
    user,
    scope,
    text(formData, 'postId'),
    {
      title: text(formData, 'title'),
      slug: text(formData, 'slug'),
      excerpt: text(formData, 'excerpt'),
      body: text(formData, 'body'),
    },
    await readCover(formData),
    dependencies(),
  );

  if (result.status === 'ok') revalidatePath('/admin/blog');
  return toState(result);
}

export async function publishPostAction(
  _previous: PostActionState,
  formData: FormData,
): Promise<PostActionState> {
  const { user, scope } = await context();
  if (!AuthorizationService.can(user, 'editPosts', scope)) {
    return { error: 'No tienes permiso para publicar en este ámbito.', success: null };
  }

  const result = await publishPost(
    user,
    scope,
    text(formData, 'postId'),
    new PrismaPostRepository(),
  );

  if (result.status === 'ok') revalidatePath('/admin/blog');
  return toState(result);
}

const DELETE_ERROR = 'No se pudo eliminar el artículo. Inténtalo de nuevo.';

async function mutateDelete(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: PostActionState }> {
  try {
    const result = await operation();
    if (result.status !== 'ok') {
      return {
        ok: false,
        state: { error: result.error ?? DELETE_ERROR, success: null },
      };
    }
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: DELETE_ERROR, success: null } };
  }
}

export async function deletePostAction(
  _previous: PostActionState,
  formData: FormData,
): Promise<PostActionState> {
  const outcome = await mutateDelete(async () => {
    const { user, scope } = await context();
    return deletePost(user, scope, text(formData, 'postId'), dependencies());
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: 'Artículo eliminado.' };
}
