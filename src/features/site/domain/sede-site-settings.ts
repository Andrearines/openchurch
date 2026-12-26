export const MAX_SEDE_SITE_TITLE_LENGTH = 120;
export const MAX_SEDE_CONTACT_EMAIL_LENGTH = 254;
export const MAX_SEDE_PHONE_LENGTH = 40;

export interface SedeSiteSettings {
  sedeId: string;
  siteTitle: string | null;
  contactEmail: string | null;
  phone: string | null;
}

export interface SedeSiteSettingsInput {
  siteTitle: string;
  contactEmail: string;
  phone: string;
}

export interface SedeSiteSettingsFields {
  siteTitle: string | null;
  contactEmail: string | null;
  phone: string | null;
}

export interface SedeSiteTexts {
  name: string;
  contactEmail: string;
  phone: string | null;
}

export interface SedeSiteSource {
  name: string;
  siteTitle: string | null;
  contactEmail: string | null;
  phone: string | null;
}

export interface ChurchContactSource {
  name: string;
  contactEmail: string;
  phone: string | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function orNull(value: string): string | null {
  return value ? value : null;
}

export function validateSedeSiteSettings(
  input: SedeSiteSettingsInput,
): { fields: SedeSiteSettingsFields } | { error: string } {
  const siteTitle = input.siteTitle.trim();
  const contactEmail = input.contactEmail.trim();
  const phone = input.phone.trim();

  if (siteTitle.length > MAX_SEDE_SITE_TITLE_LENGTH) {
    return { error: `El nombre visible no puede superar ${MAX_SEDE_SITE_TITLE_LENGTH} caracteres.` };
  }
  if (contactEmail.length > MAX_SEDE_CONTACT_EMAIL_LENGTH) {
    return { error: `El correo de contacto no puede superar ${MAX_SEDE_CONTACT_EMAIL_LENGTH} caracteres.` };
  }
  if (contactEmail && !EMAIL_PATTERN.test(contactEmail)) {
    return { error: 'Escribe un correo de contacto válido.' };
  }
  if (phone.length > MAX_SEDE_PHONE_LENGTH) {
    return { error: `El teléfono no puede superar ${MAX_SEDE_PHONE_LENGTH} caracteres.` };
  }

  return {
    fields: {
      siteTitle: orNull(siteTitle),
      contactEmail: orNull(contactEmail),
      phone: orNull(phone),
    },
  };
}

export function resolveSedeSiteTexts(
  sede: SedeSiteSource,
  church: ChurchContactSource,
): SedeSiteTexts {
  return {
    name: sede.siteTitle?.trim() || sede.name,
    contactEmail: sede.contactEmail?.trim() || church.contactEmail,
    phone: sede.phone?.trim() || church.phone,
  };
}
