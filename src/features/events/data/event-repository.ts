import { prisma } from '@/lib/db/prisma-client';
import type { Event, EventFields } from '../domain/event';

export interface EventWriteData extends EventFields {
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  authorId: string;
}

export interface EventRepository {
  list(scope: string | null, from: Date, to: Date): Promise<Event[]>;
  findById(id: string): Promise<Event | null>;
  findBySlug(slug: string): Promise<Event | null>;
  create(data: EventWriteData): Promise<Event>;
  update(id: string, data: EventWriteData): Promise<Event>;
  cancel(id: string): Promise<Event | null>;
  delete(id: string): Promise<Event | null>;
}

const includeSedes = { sedes: { select: { id: true } } } as const;

type EventRow = Omit<Event, 'sedeIds'> & { sedes: { id: string }[] };

function toEvent(row: EventRow): Event {
  const { sedes, ...event } = row;
  return { ...event, sedeIds: sedes.map((sede) => sede.id) };
}

export class PrismaEventRepository implements EventRepository {
  async list(scope: string | null, from: Date, to: Date): Promise<Event[]> {
    const rows = await prisma.event.findMany({
      where: {
        startsAt: { gte: from, lt: to },
        ...(scope === null ? { sedes: { none: {} } } : { sedes: { some: { id: scope } } }),
      },
      orderBy: { startsAt: 'asc' },
      include: includeSedes,
    });
    return rows.map(toEvent);
  }

  async findById(id: string): Promise<Event | null> {
    const row = await prisma.event.findUnique({ where: { id }, include: includeSedes });
    return row ? toEvent(row) : null;
  }

  async findBySlug(slug: string): Promise<Event | null> {
    const row = await prisma.event.findUnique({ where: { slug }, include: includeSedes });
    return row ? toEvent(row) : null;
  }

  async create(data: EventWriteData): Promise<Event> {
    const { sedeIds, ...rest } = data;
    const row = await prisma.event.create({
      data: { ...rest, sedes: { connect: sedeIds.map((id) => ({ id })) } },
      include: includeSedes,
    });
    return toEvent(row);
  }

  async update(id: string, data: EventWriteData): Promise<Event> {
    const { sedeIds, ...rest } = data;
    const row = await prisma.event.update({
      where: { id },
      data: { ...rest, sedes: { set: sedeIds.map((sedeId) => ({ id: sedeId })) } },
      include: includeSedes,
    });
    return toEvent(row);
  }

  async cancel(id: string): Promise<Event | null> {
    const row = await prisma.event.update({
      where: { id },
      data: { status: 'cancelled' },
      include: includeSedes,
    });
    return toEvent(row);
  }

  async delete(id: string): Promise<Event | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    const result = await prisma.event.deleteMany({ where: { id } });
    if (result.count !== 1) return null;
    return existing;
  }
}
