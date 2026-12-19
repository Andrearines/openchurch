import { prisma } from '@/lib/db/prisma-client';
import type { ProjectChecklistItem } from '../domain/project';

export interface ChecklistItemRepository {
  list(projectId: string): Promise<ProjectChecklistItem[]>;
  findById(id: string): Promise<ProjectChecklistItem | null>;
  create(projectId: string, label: string, order: number): Promise<ProjectChecklistItem>;
  update(id: string, label: string, order: number): Promise<ProjectChecklistItem | null>;
  toggle(
    id: string,
    done: boolean,
    doneById: string | null,
    doneAt: Date | null,
  ): Promise<ProjectChecklistItem | null>;
}

export class PrismaChecklistItemRepository implements ChecklistItemRepository {
  async list(projectId: string): Promise<ProjectChecklistItem[]> {
    return prisma.projectChecklistItem.findMany({
      where: { projectId },
      orderBy: { order: 'asc' },
    });
  }

  async findById(id: string): Promise<ProjectChecklistItem | null> {
    return prisma.projectChecklistItem.findUnique({ where: { id } });
  }

  async create(
    projectId: string,
    label: string,
    order: number,
  ): Promise<ProjectChecklistItem> {
    return prisma.projectChecklistItem.create({
      data: { projectId, label, order },
    });
  }

  async update(
    id: string,
    label: string,
    order: number,
  ): Promise<ProjectChecklistItem | null> {
    const current = await this.findById(id);
    if (!current) return null;
    return prisma.projectChecklistItem.update({ where: { id }, data: { label, order } });
  }

  async toggle(
    id: string,
    done: boolean,
    doneById: string | null,
    doneAt: Date | null,
  ): Promise<ProjectChecklistItem | null> {
    const current = await this.findById(id);
    if (!current) return null;
    return prisma.projectChecklistItem.update({
      where: { id },
      data: { done, doneById: done ? doneById : null, doneAt: done ? doneAt : null },
    });
  }
}
