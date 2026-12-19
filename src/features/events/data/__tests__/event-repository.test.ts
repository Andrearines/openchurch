import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, makeEvent } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  findMany: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    event: {
      findMany: db.findMany,
      findUnique: db.findUnique,
      create: db.create,
      update: db.update,
    },
  },
}));

import { PrismaEventRepository } from '../event-repository';

const event = makeEvent({ sedeIds: ['sede-1', 'sede-2'] });
const row = { ...event, sedes: event.sedeIds.map((id) => ({ id })) };
const TO = new Date('2027-01-01T00:00:00.000Z');

describe('PrismaEventRepository', () => {
  const repository = new PrismaEventRepository();

  beforeEach(() => {
    vi.resetAllMocks();
    db.findMany.mockResolvedValue([row]);
    db.findUnique.mockResolvedValue(row);
    db.create.mockResolvedValue(row);
    db.update.mockResolvedValue(row);
  });

  it('global = sedes none; por sede = sedes some, ambas con rango de fechas', async () => {
    await repository.list(null, NOW, TO);
    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          startsAt: { gte: NOW, lt: TO },
          sedes: { none: {} },
        },
      }),
    );

    await repository.list('sede-1', NOW, TO);
    expect(db.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          startsAt: { gte: NOW, lt: TO },
          sedes: { some: { id: 'sede-1' } },
        },
      }),
    );
  });

  it('mapea una sola fila con todas sus sedes', async () => {
    await expect(repository.findById('event-1')).resolves.toMatchObject({
      id: 'event-1',
      sedeIds: ['sede-1', 'sede-2'],
    });
  });

  it('crea y actualiza con connect/set sin duplicar filas', async () => {
    await repository.create({
      ...event,
      sedeIds: ['sede-1', 'sede-2'],
    });
    expect(db.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sedes: { connect: [{ id: 'sede-1' }, { id: 'sede-2' }] },
        }),
      }),
    );

    await repository.update('event-1', { ...event, sedeIds: ['sede-2'] });
    expect(db.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ sedes: { set: [{ id: 'sede-2' }] } }),
      }),
    );
  });

  it('cancela cambiando el estado', async () => {
    await repository.cancel('event-1');
    expect(db.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'cancelled' } }),
    );
  });
});
