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
import { deleteSermon } from '../application/delete-sermon';
import { createSermon } from '../application/create-sermon';
import { publishSermon } from '../application/publish-sermon';
import { updateSermon } from '../application/update-sermon';
import { PrismaSermonRepository } from '../data/sermon-repository';
import type { SermonAudioRef, SermonInput } from '../domain/sermon';

export interface SermonActionState {
  error: string | null;
  success: string | null;
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function inputFrom(formData: FormData): SermonInput {
  return {
    title: text(formData, 'title'),
    slug: text(formData, 'slug'),
    summary: text(formData, 'summary'),
    body: text(formData, 'body'),
    passage: text(formData, 'passage'),
    speaker: text(formData, 'speaker'),
    preachedAt: text(formData, 'preachedAt'),
  };
}

function audioFrom(formData: FormData): SermonAudioRef {
  return {
    key: text(formData, 'audioKey'),
    mime: text(formData, 'audioMime'),
    size: Number(text(formData, 'audioSize')),
  };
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
    sermons: new PrismaSermonRepository(),
    storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
  };
}

function toState(result: { status: string; error?: string }): SermonActionState {
  return result.status === 'ok'
    ? { error: null, success: 'Prédica guardada.' }
    : { error: result.error ?? 'No se pudo guardar.', success: null };
}

export async function createSermonAction(
  _previous: SermonActionState,
  formData: FormData,
): Promise<SermonActionState> {
  const { user, scope } = await context();
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return { error: 'No tienes permiso para escribir en este ámbito.', success: null };
  }

  const result = await createSermon(
    user,
    scope,
    inputFrom(formData),
    audioFrom(formData),
    await readCover(formData),
    dependencies(),
  );

  if (result.status === 'ok') revalidatePath('/admin/predicas');
  return toState(result);
}

export async function updateSermonAction(
  _previous: SermonActionState,
  formData: FormData,
): Promise<SermonActionState> {
  const { user, scope } = await context();
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return { error: 'No tienes permiso para escribir en este ámbito.', success: null };
  }

  const result = await updateSermon(
    user,
    scope,
    text(formData, 'sermonId'),
    inputFrom(formData),
    audioFrom(formData),
    await readCover(formData),
    dependencies(),
  );

  if (result.status === 'ok') revalidatePath('/admin/predicas');
  return toState(result);
}

export async function publishSermonAction(
  _previous: SermonActionState,
  formData: FormData,
): Promise<SermonActionState> {
  const { user, scope } = await context();
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return { error: 'No tienes permiso para publicar en este ámbito.', success: null };
  }

  const result = await publishSermon(
    user,
    scope,
    text(formData, 'sermonId'),
    new PrismaSermonRepository(),
  );

  if (result.status === 'ok') revalidatePath('/admin/predicas');
  return toState(result);
}

const DELETE_ERROR = 'No se pudo eliminar la prédica. Inténtalo de nuevo.';

async function mutateDelete(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: SermonActionState }> {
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

export async function deleteSermonAction(
  _previous: SermonActionState,
  formData: FormData,
): Promise<SermonActionState> {
  const outcome = await mutateDelete(async () => {
    const { user, scope } = await context();
    return deleteSermon(user, scope, text(formData, 'sermonId'), dependencies());
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: 'Prédica eliminada.' };
}
