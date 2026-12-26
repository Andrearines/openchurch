import type { SessionUser } from '@/features/auth/domain/session';
import type { ProjectRepository } from '../data/project-repository';
import type { Project } from '../domain/project';
import { canManageProject } from './create-project';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';

export type DeleteProjectResult =
  | { status: 'ok'; project: Project }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface DeleteProjectDependencies {
  projects: ProjectRepository;
  storage: FileStorageRepository;
}

const DELETE_ERROR = 'No se pudo eliminar el proyecto. Inténtalo de nuevo.';
const FORBIDDEN_ERROR = 'No tienes permiso para eliminar proyectos en este ámbito.';
const NOTFOUND_ERROR = 'No se encontró el proyecto en este ámbito.';

export async function deleteProject(
  user: SessionUser | null,
  scope: string | null,
  projectId: string,
  dependencies: DeleteProjectDependencies,
): Promise<DeleteProjectResult> {
  if (!canManageProject(user, scope, 'manageProjects')) {
    return { status: 'forbidden', error: FORBIDDEN_ERROR };
  }

  let current: Project | null;
  try {
    current = await dependencies.projects.findById(projectId);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!current) return { status: 'notfound', error: NOTFOUND_ERROR };
  if (!canManageProject(user, current.sedeId, 'manageProjects')) {
    return { status: 'forbidden', error: FORBIDDEN_ERROR };
  }

  let deleted: Project | null;
  try {
    deleted = await dependencies.projects.delete(projectId, current.sedeId);
  } catch {
    return { status: 'invalid', error: DELETE_ERROR };
  }
  if (!deleted) return { status: 'notfound', error: NOTFOUND_ERROR };

  const keys = [...new Set([current.coverKey, deleted.coverKey].filter((key): key is string => Boolean(key)))];
  let failed = false;
  for (const key of keys) {
    try {
      await dependencies.storage.delete(key);
    } catch {
      failed = true;
    }
  }
  if (failed) return { status: 'invalid', error: DELETE_ERROR };

  return { status: 'ok', project: deleted };
}
