import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, makeItem, makeProject } from '../../__tests__/fixtures';

const projectDb = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));
const itemDb = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    project: projectDb,
    projectChecklistItem: itemDb,
  },
}));

import { PrismaChecklistItemRepository } from '../checklist-item-repository';
import { PrismaProjectRepository } from '../project-repository';

const project = makeProject();
const item = makeItem();

describe('PrismaProjectRepository', () => {
  const repository = new PrismaProjectRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    projectDb.findMany.mockResolvedValue([project]);
    projectDb.findUnique.mockResolvedValue(project);
    projectDb.findFirst.mockResolvedValue(project);
    projectDb.create.mockResolvedValue(project);
    projectDb.update.mockResolvedValue(project);
  });

  it('filtra por sedeId (null = global)', async () => {
    await repository.list(null);
    expect(projectDb.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { sedeId: null } }),
    );

    await repository.findBySlug('proyecto-uno', 'sede-1');
    expect(projectDb.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: 'proyecto-uno', sedeId: 'sede-1' } }),
    );
  });

  it('crea con authorId y portada', async () => {
    await repository.create({
      ...project,
      coverKey: 'projects/a.png',
      coverMime: 'image/png',
      coverSize: 10,
    });
    expect(projectDb.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ authorId: project.authorId, coverKey: 'projects/a.png' }),
      }),
    );
  });
});

describe('PrismaChecklistItemRepository', () => {
  const repository = new PrismaChecklistItemRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    itemDb.findMany.mockResolvedValue([item]);
    itemDb.findUnique.mockResolvedValue(item);
    itemDb.create.mockResolvedValue(item);
    itemDb.update.mockResolvedValue(item);
  });

  it('lista ordenado y crea con orden y proyecto', async () => {
    await repository.list('project-1');
    expect(itemDb.findMany).toHaveBeenCalledWith({
      where: { projectId: 'project-1' },
      orderBy: { order: 'asc' },
    });

    await repository.create('project-1', 'Nueva tarea', 3);
    expect(itemDb.create).toHaveBeenCalledWith({
      data: { projectId: 'project-1', label: 'Nueva tarea', order: 3 },
    });
  });

  it('guarda doneBy/doneAt al marcar y los limpia al desmarcar', async () => {
    await repository.toggle('item-1', true, 'user-2', NOW);
    expect(itemDb.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: { done: true, doneById: 'user-2', doneAt: NOW },
    });

    await repository.toggle('item-1', false, null, null);
    expect(itemDb.update).toHaveBeenLastCalledWith({
      where: { id: 'item-1' },
      data: { done: false, doneById: null, doneAt: null },
    });
  });
});
