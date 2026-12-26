import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, makeItem, makeProject } from '../../__tests__/fixtures';

const projectDb = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  deleteMany: vi.fn(),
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
    projectDb.deleteMany.mockResolvedValue({ count: 1 });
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

  it('elimina solo proyectos del ámbito y devuelve la fila previa con checklist', async () => {
    const deleted = await repository.delete('project-1', 'sede-1');

    expect(deleted).toEqual(project);
    expect(projectDb.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'project-1', sedeId: 'sede-1' } }),
    );
    expect(projectDb.deleteMany).toHaveBeenCalledWith({
      where: { id: 'project-1', sedeId: 'sede-1' },
    });

    await repository.delete('project-global', null);
    expect(projectDb.deleteMany).toHaveBeenLastCalledWith({
      where: { id: 'project-global', sedeId: null },
    });
  });

  it('no elimina si la fila no está en el ámbito o desaparece antes', async () => {
    projectDb.findFirst.mockResolvedValueOnce(null);
    await expect(repository.delete('project-ajeno', 'sede-1')).resolves.toBeNull();
    expect(projectDb.deleteMany).not.toHaveBeenCalled();

    projectDb.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(repository.delete('project-1', 'sede-1')).resolves.toBeNull();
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
