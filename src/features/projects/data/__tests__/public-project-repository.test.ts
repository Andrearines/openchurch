import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeItem, makeProject } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({ findMany: vi.fn(), findFirst: vi.fn() }));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: { project: { findMany: db.findMany, findFirst: db.findFirst } },
}));

import { PrismaPublicProjectRepository } from '../public-project-repository';

const project = makeProject({ checklistItems: [makeItem({ done: true }), makeItem({ id: 'i2' })] });

describe('PrismaPublicProjectRepository', () => {
  const repository = new PrismaPublicProjectRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([project]);
    db.findFirst.mockResolvedValue(project);
  });

  it('global = TODOS los proyectos sin filtro de sede, una sola fila por proyecto', async () => {
    const rows = await repository.list(null);

    expect(db.findMany).toHaveBeenCalledWith({
      where: undefined,
      include: { checklistItems: { orderBy: { order: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    expect(rows).toHaveLength(1);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it('por sede filtra por sedeId', async () => {
    await repository.list('sede-1');
    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { sedeId: 'sede-1' } }),
    );
  });

  it('detalle global vs por sede', async () => {
    await repository.findBySlug('proyecto-uno', null);
    expect(db.findFirst).toHaveBeenCalledWith({
      where: { slug: 'proyecto-uno' },
      include: { checklistItems: { orderBy: { order: 'asc' } } },
    });

    await repository.findBySlug('proyecto-uno', 'sede-1');
    expect(db.findFirst).toHaveBeenLastCalledWith({
      where: { slug: 'proyecto-uno', sedeId: 'sede-1' },
      include: { checklistItems: { orderBy: { order: 'asc' } } },
    });
  });
});
