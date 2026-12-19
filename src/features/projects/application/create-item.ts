import type { SessionUser } from '@/features/auth/domain/session';
import type { ChecklistItemRepository } from '../data/checklist-item-repository';
import type { ProjectRepository } from '../data/project-repository';
import type { Project, ProjectChecklistItem } from '../domain/project';
import { canManageProject } from './create-project';

export type ChecklistResult =
  | { status: 'ok'; item: ProjectChecklistItem }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface ChecklistDependencies {
  projects: ProjectRepository;
  items: ChecklistItemRepository;
}

export async function loadAuthorizedProject(
  user: SessionUser | null,
  projectId: string,
  dependencies: ChecklistDependencies,
): Promise<{ project: Project } | { status: 'forbidden' | 'notfound'; error: string }> {
  const project = await dependencies.projects.findById(projectId);
  if (!project) return { status: 'notfound', error: 'No se encontró el proyecto.' };
  if (!canManageProject(user, project.sedeId, 'markChecklistItem')) {
    return {
      status: 'forbidden',
      error: 'No tienes permiso para gestionar el checklist de esta sede.',
    };
  }
  return { project };
}

export async function createItem(
  user: SessionUser | null,
  projectId: string,
  label: string,
  order: number,
  dependencies: ChecklistDependencies,
): Promise<ChecklistResult> {
  const loaded = await loadAuthorizedProject(user, projectId, dependencies);
  if ('error' in loaded) return loaded;

  const cleanLabel = label.trim();
  if (!cleanLabel) return { status: 'invalid', error: 'Escribe la tarea.' };
  if (!Number.isInteger(order) || order < 0) {
    return { status: 'invalid', error: 'El orden no es válido.' };
  }

  return {
    status: 'ok',
    item: await dependencies.items.create(projectId, cleanLabel, order),
  };
}
