import type { PublicSiteRepository } from '../data/public-site-repository';
import type { SiteSettingsRepository } from '../data/site-settings-repository';
import type { PublicSede, PublicSite } from '../domain/public-site';
import type { SiteSettings } from '../domain/site-settings';

export const churchFixture = {
  name: 'Iglesia Gracia',
  contactEmail: 'hola@gracia.org',
  phone: '+57 300 123 4567',
  currency: 'USD',
  timezone: 'America/Bogota',
  logoKey: 'logos/gracia.png',
};

export const sedeFixture: PublicSede = {
  id: 'sede-1',
  name: 'Templo Principal',
  slug: 'templo-principal',
  location: 'Bogotá',
  city: 'Bogotá',
  address: 'Calle 1 # 2-3',
  pastorName: 'Ana Pérez',
  pastorEmail: 'pastor@gracia.org',
  logoKey: null,
  siteTitle: null,
  contactEmail: null,
  phone: null,
};

export function makeSite(overrides: Partial<PublicSite> = {}): PublicSite {
  return { ...churchFixture, sedes: [sedeFixture], ...overrides };
}

export const settingsFixture: SiteSettings = {
  ...churchFixture,
  logoKey: 'logos/antiguo.png',
  logoMime: 'image/png',
  logoSize: 10,
};

export const settingsInput = {
  name: 'Iglesia Renovada',
  contactEmail: 'nuevo@gracia.org',
  phone: '+57 300 999 8888',
  currency: 'COP',
  timezone: 'America/Bogota',
};

export function makeSettingsRepository(value: SiteSettings | null = settingsFixture) {
  const current = value ? { ...value } : null;
  const repository: SiteSettingsRepository = {
    find: async () => (current ? { ...current } : null),
    update: async (settings) => {
      if (!current) throw new Error('Sin configuración');
      Object.assign(current, settings);
    },
  };
  return { current, repository };
}

export function makeRepository(site: typeof churchFixture | null = churchFixture, sedes: PublicSede[] = [sedeFixture]) {
  const repository: PublicSiteRepository = {
    findChurch: async () => site,
    findBySlug: async (slug: string) => sedes.find((sede) => sede.slug === slug) ?? null,
    listSedes: async () => sedes,
  };
  return repository;
}
