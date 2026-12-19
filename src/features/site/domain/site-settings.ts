import { CURRENCIES } from '@/features/setup/domain/install-input';

export interface SiteSettings {
  name: string;
  contactEmail: string;
  phone: string | null;
  currency: string;
  timezone: string;
  logoKey: string | null;
  logoMime: string | null;
  logoSize: number | null;
}

export interface SiteSettingsInput {
  name: string;
  contactEmail: string;
  phone: string;
  currency: string;
  timezone: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSiteSettings(
  input: SiteSettingsInput,
): { fields: SiteSettingsInput } | { error: string } {
  const fields = {
    name: input.name.trim(),
    contactEmail: input.contactEmail.trim(),
    phone: input.phone.trim(),
    currency: input.currency.trim(),
    timezone: input.timezone.trim(),
  };

  if (!fields.name) return { error: 'Escribe el nombre de la iglesia.' };
  if (!EMAIL_PATTERN.test(fields.contactEmail)) {
    return { error: 'Escribe un correo de contacto válido.' };
  }
  if (!CURRENCIES.some((currency) => currency === fields.currency)) {
    return { error: 'Elige una moneda de la lista.' };
  }
  if (!fields.timezone) return { error: 'Escribe una zona horaria.' };

  return { fields };
}

export function siteSettingsLogoUrl(settings: Pick<SiteSettings, 'logoKey'>): string | null {
  return settings.logoKey ? `/api/assets/${settings.logoKey}` : null;
}
