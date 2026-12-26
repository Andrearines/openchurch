export interface PublicSede {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  city: string | null;
  address: string | null;
  pastorName: string;
  pastorEmail: string;
  logoKey: string | null;
  siteTitle: string | null;
  contactEmail: string | null;
  phone: string | null;
}

export interface PublicSite {
  name: string;
  contactEmail: string;
  phone: string | null;
  currency: string;
  timezone: string;
  logoKey: string | null;
  sedes: PublicSede[];
}

export function publicLogoUrl(logoKey: string | null): string | null {
  return logoKey ? `/api/assets/${logoKey}` : null;
}

export function publicSedeUrl(sede: Pick<PublicSede, 'slug'>): string {
  return `/web/${sede.slug}`;
}

export function publicSedeLocation(sede: PublicSede): string {
  return sede.location ?? sede.city ?? sede.address ?? 'Ubicación por anunciar';
}
