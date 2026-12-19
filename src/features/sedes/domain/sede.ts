export interface Sede {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  city: string | null;
  address: string | null;
  pastorName: string;
  pastorEmail: string;
  logoKey: string | null;
  logoMime: string | null;
  logoSize: number | null;
  isMain: boolean;
}

export interface SedeWriteData {
  name: string;
  slug: string;
  location: string | null;
  city: string | null;
  address: string | null;
  pastorName: string;
  pastorEmail: string;
  logoKey: string | null;
  logoMime: string | null;
  logoSize: number | null;
  isMain: boolean;
}

export function sedeDisplayName(sede: Pick<Sede, 'name' | 'location'>): string {
  return sede.location ? `${sede.name} · ${sede.location}` : sede.name;
}

export function sedeLogoUrl(sede: Pick<Sede, 'logoKey'>): string | null {
  return sede.logoKey ? `/api/assets/${sede.logoKey}` : null;
}
