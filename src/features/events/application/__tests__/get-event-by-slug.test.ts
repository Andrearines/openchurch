import { describe, expect, it } from 'vitest';
import type { PublicSiteRepository } from '@/features/site/data/public-site-repository';
import { makePublicEvent, makePublicEventRepository } from '../../__tests__/fixtures';
import { getEventBySlug, getEventBySlugForSedeSlug } from '../get-event-by-slug';

const shared = makePublicEvent({ slug: 'compartido', sedeIds: ['sede-1', 'sede-2'] });
const cancelled = makePublicEvent({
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

describe('getEventBySlug', () => {
  it('devuelve el evento programado con zona horaria, nunca cancelados', async () => {
    const events = makePublicEventRepository([shared, cancelled]);

    await expect(getEventBySlug('compartido', null, { events, sites })).resolves.toMatchObject({
      event: { slug: 'compartido' },
      timezone: 'America/Bogota',
    });
    await expect(getEventBySlug('cancelado', null, { events, sites })).resolves.toBeNull();
  });

  it('por sede rechaza eventos ajenos y resuelve sede inexistente', async () => {
    const events = makePublicEventRepository([shared]);
    const deps = { events, sites };

    await expect(getEventBySlug('compartido', 'sede-1', deps)).resolves.toMatchObject({
      event: { slug: 'compartido' },
    });
    await expect(getEventBySlug('compartido', 'sede-2', deps)).resolves.toMatchObject({
      event: { slug: 'compartido' },
    });
    await expect(getEventBySlug('compartido', 'sede-3', deps)).resolves.toBeNull();

    await expect(getEventBySlugForSedeSlug('templo', 'compartido', deps)).resolves.toMatchObject({
      sede: { slug: 'templo' },
    });
    await expect(getEventBySlugForSedeSlug('inexistente', 'compartido', deps)).resolves.toBeNull();
  });
});
