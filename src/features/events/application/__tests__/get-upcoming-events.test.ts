import { describe, expect, it } from 'vitest';
import type { PublicSiteRepository } from '@/features/site/data/public-site-repository';
import { makePublicEvent, makePublicEventRepository, NOW } from '../../__tests__/fixtures';
import { getUpcomingEvents, getUpcomingEventsForSedeSlug } from '../get-upcoming-events';

const TO = new Date('2027-01-01T00:00:00.000Z');
const globalEvent = makePublicEvent({ id: 'e-global', slug: 'global', sedeIds: [] });
const shared = makePublicEvent({
  id: 'e-shared',
  slug: 'compartido',
  sedeIds: ['sede-1', 'sede-2'],
});
const cancelled = makePublicEvent({
  id: 'e-cancelado',
  slug: 'cancelado',
  status: 'cancelled',
  sedeIds: ['sede-1'],
});

const sites: PublicSiteRepository = {
  findChurch: async () => ({
    name: 'Iglesia Gracia',
    contactEmail: 'hola@gracia.org',
    phone: null,
    currency: 'USD',
    timezone: 'America/Bogota',
    logoKey: null,
  }),
  findBySlug: async (slug) =>
    slug === 'templo'
      ? {
          id: 'sede-1',
          name: 'Templo',
          slug: 'templo',
          location: null,
          city: null,
          address: null,
          pastorName: 'Ana',
          pastorEmail: 'ana@gracia.org',
          logoKey: null,
          siteTitle: null,
          contactEmail: null,
          phone: null,
        }
      : null,
  listSedes: async () => [],
};

describe('getUpcomingEvents', () => {
  it('global agrega todos los programados, una sola fila por evento', async () => {
    const view = await getUpcomingEvents(null, NOW, TO, {
      events: makePublicEventRepository([globalEvent, shared, cancelled]),
      sites,
    });

    expect(view.events.map((event) => event.slug)).toEqual(['global', 'compartido']);
    expect(new Set(view.events.map((event) => event.id)).size).toBe(view.events.length);
    expect(view.timezone).toBe('America/Bogota');
  });

  it('por sede devuelve propios y compartidos sin duplicar ni incluir cancelados', async () => {
    const own = makePublicEvent({ id: 'e-own', slug: 'propio', sedeIds: ['sede-1'] });
    const view = await getUpcomingEvents('sede-1', NOW, TO, {
      events: makePublicEventRepository([globalEvent, own, shared, cancelled]),
      sites,
    });

    expect(view.events.map((event) => event.slug)).toEqual(['propio', 'compartido']);
    expect(new Set(view.events.map((event) => event.id)).size).toBe(view.events.length);
  });

  it('resuelve la sede por slug y usa su zona horaria', async () => {
    const result = await getUpcomingEventsForSedeSlug('templo', NOW, TO, {
      events: makePublicEventRepository([shared]),
      sites,
    });

    expect(result).toMatchObject({ sede: { slug: 'templo' }, timezone: 'America/Bogota' });
    expect(result?.events.map((event) => event.slug)).toEqual(['compartido']);

    await expect(
      getUpcomingEventsForSedeSlug('inexistente', NOW, TO, {
        events: makePublicEventRepository([shared]),
        sites,
      }),
    ).resolves.toBeNull();
  });
});
