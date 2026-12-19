import type { SessionUser } from '@/features/auth/domain/session';
import { validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import type { ProjectWriteData } from '../data/project-repository';
import { validateProjectInput, type ProjectInput } from '../domain/project';
import {
  canManageProject,
  uploadProjectCover,
  type ProjectDependencies,
  type ProjectResult,
} from './create-project';

export async function updateProject(
  user: SessionUser | null,
  projectId: string,
  input: ProjectInput,
  sedeId: string | null,
  cover: LogoFile | null,
  dependencies: ProjectDependencies,
): Promise<ProjectResult> {
  const current = await dependencies.projects.findById(projectId);
  if (!current) return { status: 'notfound', error: 'No se encontró el proyecto.' };
  if (
    !canManageProject(user, current.sedeId, 'manageProjects') ||
    !canManageProject(user, sedeId, 'manageProjects')
  ) {
    return { status: 'forbidden', error: 'No tienes permiso para editar en este ámbito.' };
  }

  const parsed = validateProjectInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const coverError = validateLogo(cover);
  if (coverError) return { status: 'invalid', error: coverError };

  const duplicate = await dependencies.projects.findBySlug(parsed.fields.slug, sedeId);
  if (duplicate && duplicate.id !== projectId) {
    return { status: 'invalid', error: 'Ya existe un proyecto con ese identificador en este ámbito.' };
  }

  const uploaded = await uploadProjectCover(cover, dependencies.storage);
  const data: ProjectWriteData = {
    ...parsed.fields,
    coverKey: uploaded?.key ?? current.coverKey,
    coverMime: uploaded?.mime ?? current.coverMime,
    coverSize: uploaded?.size ?? current.coverSize,
    sedeId,
    authorId: current.authorId,
  };

  try {
    const project = await dependencies.projects.update(projectId, data);
    if (!project) return { status: 'notfound', error: 'No se encontró el proyecto.' };
    if (uploaded && current.coverKey && current.coverKey !== uploaded.key) {
      await dependencies.storage.delete(current.coverKey).catch(() => undefined);
    }
    return { status: 'ok', project };
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar el proyecto. Inténtalo de nuevo.' };
  }
}
