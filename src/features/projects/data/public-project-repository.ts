import { prisma } from '@/lib/db/prisma-client';
import type { Project } from '../domain/project';

export type PublicProject = Project;

export interface PublicProjectRepository {
  list(scope: string | null): Promise<PublicProject[]>;
  findBySlug(slug: string, scope: string | null): Promise<PublicProject | null>;
}

const includeChecklist = { checklistItems: { orderBy: { order: 'asc' } } } as const;

export class PrismaPublicProjectRepository implements PublicProjectRepository {
  /**
   * Decisión del usuario (Q-023): global = TODOS los proyectos, sin filtro de sedes.
   * Un proyecto pertenece a una sola sede, así que findMany no duplica filas.
   */
  async list(scope: string | null): Promise<PublicProject[]> {
    return prisma.project.findMany({
      where: scope === null ? undefined : { sedeId: scope },
      include: includeChecklist,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findBySlug(slug: string, scope: string | null): Promise<PublicProject | null> {
    return prisma.project.findFirst({
      where: { slug, ...(scope === null ? {} : { sedeId: scope }) },
      include: includeChecklist,
    });
  }
}
