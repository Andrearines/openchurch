import { prisma } from '@/lib/db/prisma-client';
import type { Event } from '../domain/event';

/** En listados no se consultan las sedes: findMany devuelve una fila por evento, sin duplicados. */
export type PublicEvent = Omit<Event, 'sedeIds'> & { sedeIds?: string[] };

export interface PublicEventRepository {
  listPublished(scope: string | null, from: Date, to: Date): Promise<PublicEvent[]>;
  findPublishedBySlug(slug: string, scope: string | null): Promise<PublicEvent | null>;
}

export class PrismaPublicEventRepository implements PublicEventRepository {
  /**
   * Global = TODOS los eventos programados (decisión del usuario): sin filtro de sedes.
   * Por sede = eventos cuya unión incluye esa sede. findMany devuelve una fila por Event,
   * así que un compartido nunca se duplica.
   */
  async listPublished(scope: string | null, from: Date, to: Date): Promise<PublicEvent[]> {
    return prisma.event.findMany({
      where: {
        status: 'scheduled',
        startsAt: { gte: from, lt: to },
        ...(scope === null ? {} : { sedes: { some: { id: scope } } }),
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  async findPublishedBySlug(slug: string, scope: string | null): Promise<PublicEvent | null> {
    const row = await prisma.event.findFirst({
      where: {
        slug,
        status: 'scheduled',
        ...(scope === null ? {} : { sedes: { some: { id: scope } } }),
      },
    });
    if (!row) return null;

    const sedes = await prisma.sede.findMany({
      where: { events: { some: { id: row.id } } },
      select: { id: true },
    });
    return {
      ...row,
      sedeIds: sedes.map((sede) => sede.id),
    };
  }
}
