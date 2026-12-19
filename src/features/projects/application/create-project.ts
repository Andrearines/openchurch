import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { logoExtension, validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import { randomUUID } from 'node:crypto';
import type { ProjectRepository, ProjectWriteData } from '../data/project-repository';
import { validateProjectInput, type Project, type ProjectInput } from '../domain/project';

export type ProjectResult =
  | { status: 'ok'; project: Project }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface ProjectDependencies {
  projects: ProjectRepository;
  storage: FileStorageRepository;
}

export function canManageProject(
  user: SessionUser | null,
  sedeId: string | null,
  action: 'manageProjects' | 'markChecklistItem',
): boolean {
  return AuthorizationService.can(user, action, sedeId);
}

export async function uploadProjectCover(
  cover: LogoFile | null,
  storage: FileStorageRepository,
): Promise<{ key: string; mime: string; size: number } | null> {
  if (!cover) return null;
  const uploaded = {
    key: `projects/${randomUUID()}.${logoExtension(cover.mime)}`,
    mime: cover.mime,
    size: cover.size,
  };
  await storage.put(uploaded.key, cover.bytes, cover.mime);
  return uploaded;
}

export async function createProject(
  user: SessionUser | null,
  input: ProjectInput,
  sedeId: string | null,
  cover: LogoFile | null,
  dependencies: ProjectDependencies,
): Promise<ProjectResult> {
  if (!canManageProject(user, sedeId, 'manageProjects')) {
    return { status: 'forbidden', error: 'No tienes permiso para crear proyectos en este ámbito.' };
  }

  const parsed = validateProjectInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const coverError = validateLogo(cover);
  if (coverError) return { status: 'invalid', error: coverError };

  if (await dependencies.projects.findBySlug(parsed.fields.slug, sedeId)) {
    return { status: 'invalid', error: 'Ya existe un proyecto con ese identificador en este ámbito.' };
  }

  const uploaded = await uploadProjectCover(cover, dependencies.storage);
  const data: ProjectWriteData = {
    ...parsed.fields,
    coverKey: uploaded?.key ?? null,
    coverMime: uploaded?.mime ?? null,
    coverSize: uploaded?.size ?? null,
    sedeId,
    authorId: user!.id,
  };

  try {
    return { status: 'ok', project: await dependencies.projects.create(data) };
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar el proyecto. Inténtalo de nuevo.' };
  }
}
