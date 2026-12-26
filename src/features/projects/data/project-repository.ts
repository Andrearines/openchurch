import { prisma } from '@/lib/db/prisma-client';
import type { Project } from '../domain/project';

export interface ProjectWriteData {
  slug: string;
  title: string;
  description: string;
  goalAmount: number;
  targetDate: Date | null;
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  sedeId: string | null;
  authorId: string;
}

export interface ProjectRepository {
  list(scope: string | null): Promise<Project[]>;
  findById(id: string): Promise<Project | null>;
  findBySlug(slug: string, scope: string | null): Promise<Project | null>;
  create(data: ProjectWriteData): Promise<Project>;
  update(id: string, data: ProjectWriteData): Promise<Project | null>;
  delete(id: string, scope: string | null): Promise<Project | null>;
}

const includeItems = { checklistItems: { orderBy: { order: 'asc' } } } as const;

export class PrismaProjectRepository implements ProjectRepository {
  async list(scope: string | null): Promise<Project[]> {
    return prisma.project.findMany({
      where: { sedeId: scope },
      include: includeItems,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<Project | null> {
    return prisma.project.findUnique({ where: { id }, include: includeItems });
  }

  async findBySlug(slug: string, scope: string | null): Promise<Project | null> {
    return prisma.project.findFirst({
      where: { slug, sedeId: scope },
      include: includeItems,
    });
  }

  async create(data: ProjectWriteData): Promise<Project> {
    return prisma.project.create({ data, include: includeItems });
  }

  async update(id: string, data: ProjectWriteData): Promise<Project | null> {
    const current = await this.findById(id);
    if (!current) return null;
    return prisma.project.update({ where: { id }, data, include: includeItems });
  }

  async delete(id: string, scope: string | null): Promise<Project | null> {
    const existing = await prisma.project.findFirst({
      where: { id, sedeId: scope },
      include: includeItems,
    });
    if (!existing) return null;
    const result = await prisma.project.deleteMany({ where: { id, sedeId: scope } });
    if (result.count !== 1) return null;
    return existing;
  }
}
