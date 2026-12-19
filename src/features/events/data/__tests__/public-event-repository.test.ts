import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent, NOW } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({ findMany: vi.fn(), findFirst: vi.fn(), findSedes: vi.fn() }));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    event: { findMany: db.findMany, findFirst: db.findFirst },
    sede: { findMany: db.findSedes },
  },
}));

import { PrismaPublicEventRepository } from '../public-event-repository';

const TO = new Date('2027-01-01T00:00:00.000Z');
const globalEvent = makePublicEvent({ id: 'e-global', slug: 'global', sedeIds: [] });
const shared = makePublicEvent({ id: 'e-shared', slug: 'compartido', sedeIds: ['sede-1', 'sede-2'] });

describe('PrismaPublicEventRepository', () => {
  const repository = new PrismaPublicEventRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([globalEvent, shared]);
    db.findFirst.mockResolvedValue(shared);
    db.findSedes.mockResolvedValue([{ id: 'sede-1' }, { id: 'sede-2' }]);
  });

  it('global = todos los programados SIN filtro de sedes y sin duplicar compartidos', async () => {
    const events = await repository.listPublished(null, NOW, TO);

    expect(db.findMany).toHaveBeenCalledWith({
      where: { status: 'scheduled', startsAt: { gte: NOW, lt: TO } },
      orderBy: { startsAt: 'asc' },
    });
    expect(events).toHaveLength(2);
    expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
    expect(events.some((event) => (event.sedeIds ?? []).length > 1)).toBe(true);
  });

  it('por sede filtra por unión, una sola fila para el compartido', async () => {
    await repository.listPublished('sede-1', NOW, TO);

    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'scheduled',
          startsAt: { gte: NOW, lt: TO },
          sedes: { some: { id: 'sede-1' } },
        },
      }),
    );
  });

  it('el detalle solo devuelve programados y expone sus sedes', async () => {
    await expect(repository.findPublishedBySlug('compartido', null)).resolves.toMatchObject({
      sedeIds: ['sede-1', 'sede-2'],
    });
    expect(db.findFirst).toHaveBeenCalledWith({
      where: { slug: 'compartido', status: 'scheduled' },
    });

    db.findFirst.mockResolvedValue(null);
    await expect(repository.findPublishedBySlug('cancelado', null)).resolves.toBeNull();
  });
});
