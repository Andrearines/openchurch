'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import type { LogoFile } from '@/features/setup/domain/logo';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidateCmsLayouts } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createItem } from '../application/create-item';
import { createProject } from '../application/create-project';
import { deleteProject } from '../application/delete-project';
import { toggleItem } from '../application/toggle-item';
import { updateItem } from '../application/update-item';
import { updateProject } from '../application/update-project';
import { PrismaChecklistItemRepository } from '../data/checklist-item-repository';
import { PrismaProjectRepository } from '../data/project-repository';
import type { ProjectInput } from '../domain/project';

export interface ProjectActionState {
  error: string | null;
  success: string | null;
}

const PROJECTS_PATH = '/admin/proyectos';
const SAVE_ERROR = 'No se pudo guardar. Inténtalo de nuevo.';
const DELETE_ERROR = 'No se pudo eliminar el proyecto. Inténtalo de nuevo.';

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function inputFrom(formData: FormData): ProjectInput {
  return {
    title: text(formData, 'title'),
    slug: text(formData, 'slug'),
    description: text(formData, 'description'),
    goalAmount: text(formData, 'goalAmount'),
    targetDate: text(formData, 'targetDate'),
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

function projectDependencies() {
  return {
    projects: new PrismaProjectRepository(),
    storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
  };
}

function checklistDependencies() {
  return {
    projects: new PrismaProjectRepository(),
    items: new PrismaChecklistItemRepository(),
  };
}

function toState(result: { status: string; error?: string }): ProjectActionState {
  return result.status === 'ok'
    ? { error: null, success: 'Guardado.' }
    : { error: result.error ?? 'No se pudo guardar.', success: null };
}

async function mutate(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: ProjectActionState }> {
  try {
    const result = await operation();
    if (result.status !== 'ok') return { ok: false, state: toState(result) };
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: SAVE_ERROR, success: null } };
  }
}

export async function createProjectAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const outcome = await mutate(async () => {
    const { user } = await context();
    return createProject(
      user,
      inputFrom(formData),
      text(formData, 'sedeId') || null,
      await readCover(formData),
      projectDependencies(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  redirect(PROJECTS_PATH);
}

export async function updateProjectAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const outcome = await mutate(async () => {
    const { user } = await context();
    return updateProject(
      user,
      text(formData, 'projectId'),
      inputFrom(formData),
      text(formData, 'sedeId') || null,
      await readCover(formData),
      projectDependencies(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  redirect(PROJECTS_PATH);
}

export async function createItemAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const outcome = await mutate(async () => {
    const { user } = await context();
    return createItem(
      user,
      text(formData, 'projectId'),
      text(formData, 'label'),
      Number(text(formData, 'order')),
      checklistDependencies(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

export async function updateItemAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const outcome = await mutate(async () => {
    const { user } = await context();
    return updateItem(
      user,
      text(formData, 'itemId'),
      text(formData, 'label'),
      Number(text(formData, 'order')),
      checklistDependencies(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

export async function toggleItemAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const outcome = await mutate(async () => {
    const { user } = await context();
    return toggleItem(
      user,
      text(formData, 'itemId'),
      text(formData, 'done') === 'on',
      checklistDependencies(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

async function mutateDelete(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: ProjectActionState }> {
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

export async function deleteProjectAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const outcome = await mutateDelete(async () => {
    const { user, scope } = await context();
    return deleteProject(user, scope, text(formData, 'projectId'), projectDependencies());
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: 'Proyecto eliminado.' };
}
