import type { EventRepository, EventWriteData } from '../data/event-repository';
import type { PublicEvent, PublicEventRepository } from '../data/public-event-repository';
import type { Event } from '../domain/event';

export const NOW = new Date('2026-12-18T12:00:00.000Z');

export function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'event-1',
    slug: 'evento-uno',
    title: 'Evento uno',
    description: 'Descripción del evento',
    location: 'Salón principal',
    startsAt: new Date('2026-12-20T10:00:00.000Z'),
    endsAt: new Date('2026-12-20T12:00:00.000Z'),
    coverKey: null,
    coverMime: null,
    coverSize: null,
    authorId: 'user-1',
    status: 'scheduled',
    sedeIds: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

export function makeRepository(initial: Event[] = []) {
  const rows: Event[] = initial.map((row) => ({ ...row }));
  const repository: EventRepository = {
    list: async (scope, from, to) =>
      rows
        .filter(
          (event) =>
            event.startsAt >= from &&
            event.startsAt < to &&
            (scope === null
              ? event.sedeIds.length === 0
              : event.sedeIds.includes(scope)),
        )
        .map((event) => ({ ...event })),
    findById: async (id) => rows.find((event) => event.id === id) ?? null,
    findBySlug: async (slug) => rows.find((event) => event.slug === slug) ?? null,
    create: async (data: EventWriteData) => {
      const event: Event = {
        ...data,
        id: `event-${rows.length + 1}`,
        status: 'scheduled',
        createdAt: NOW,
        updatedAt: NOW,
      };
      rows.push(event);
      return { ...event };
    },
    update: async (id, data) => {
      const index = rows.findIndex((event) => event.id === id);
      if (index < 0) throw new Error('Evento no encontrado');
      rows[index] = { ...rows[index], ...data };
      return { ...rows[index] };
    },
    cancel: async (id) => {
      const event = rows.find((item) => item.id === id);
      if (!event) return null;
      event.status = 'cancelled';
      return { ...event };
    },
    delete: async (id) => {
      const index = rows.findIndex((event) => event.id === id);
      if (index < 0) return null;
      const [removed] = rows.splice(index, 1);
      return { ...removed };
    },
  };
  return { rows, repository };
}

export const eventInput = {
  title: 'Nuevo evento',
  slug: 'Nuevo Evento!',
  description: 'Descripción del nuevo evento',
  location: 'Templo',
  startsAt: '2026-12-20T10:00',
  endsAt: '2026-12-20T12:00',
  sedeIds: [] as string[],
};

export function makePublicEvent(overrides: Partial<PublicEvent> = {}): PublicEvent {
  return makeEvent(overrides);
}

export function makePublicEventRepository(events: PublicEvent[] = []) {
  const repository: PublicEventRepository = {
    listPublished: async (scope, from, to) =>
      events.filter(
        (event) =>
          event.startsAt >= from &&
          event.startsAt < to &&
          event.status === 'scheduled' &&
          (scope === null || (event.sedeIds ?? []).includes(scope)),
      ),
    findPublishedBySlug: async (slug, scope) =>
      events.find(
        (event) =>
          event.slug === slug &&
          event.status === 'scheduled' &&
          (scope === null || (event.sedeIds ?? []).includes(scope)),
      ) ?? null,
  };
  return repository;
}

export function cover(mime = 'image/png', size = 1024) {
  return { fileName: 'cover.png', mime, size, bytes: new Uint8Array(size) };
}
