'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import type { LogoFile } from '@/features/setup/domain/logo';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { createItem } from '../application/create-item';
import { createProject } from '../application/create-project';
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

export async function createProjectAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await context();
  const result = await createProject(
    user,
    inputFrom(formData),
    text(formData, 'sedeId') || null,
    await readCover(formData),
    projectDependencies(),
  );
  if (result.status === 'ok') revalidatePath('/admin/proyectos');
  return toState(result);
}

export async function updateProjectAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await context();
  const result = await updateProject(
    user,
    text(formData, 'projectId'),
    inputFrom(formData),
    text(formData, 'sedeId') || null,
    await readCover(formData),
    projectDependencies(),
  );
  if (result.status === 'ok') revalidatePath('/admin/proyectos');
  return toState(result);
}

export async function createItemAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await context();
  const result = await createItem(
    user,
    text(formData, 'projectId'),
    text(formData, 'label'),
    Number(text(formData, 'order')),
    checklistDependencies(),
  );
  if (result.status === 'ok') revalidatePath('/admin/proyectos');
  return toState(result);
}

export async function updateItemAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await context();
  const result = await updateItem(
    user,
    text(formData, 'itemId'),
    text(formData, 'label'),
    Number(text(formData, 'order')),
    checklistDependencies(),
  );
  if (result.status === 'ok') revalidatePath('/admin/proyectos');
  return toState(result);
}

export async function toggleItemAction(
  _previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const { user } = await context();
  const result = await toggleItem(
    user,
    text(formData, 'itemId'),
    text(formData, 'done') === 'on',
    checklistDependencies(),
  );
  if (result.status === 'ok') revalidatePath('/admin/proyectos');
  return toState(result);
}
