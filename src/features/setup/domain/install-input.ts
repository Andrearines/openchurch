export interface InstallInput {
  churchName: string;
  contactEmail: string;
  phone: string;
  currency: string;
  timezone: string;
  sedeName: string;
  sedeSlug: string;
  location: string;
  pastorName: string;
  pastorEmail: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  adminPasswordConfirm: string;
}

export type InstallField = keyof InstallInput | 'logo' | 'form';
export type FieldErrors = Partial<Record<InstallField, string>>;

export const CURRENCIES = ['USD', 'EUR', 'MXN', 'COP', 'ARS', 'CLP', 'PEN'] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function validateInstallInput(input: InstallInput): FieldErrors {
  const errors: FieldErrors = {};

  if (!input.churchName.trim()) errors.churchName = 'Escribe el nombre de tu iglesia.';
  if (!isEmail(input.contactEmail)) errors.contactEmail = 'Escribe un correo de contacto válido.';
  if (!CURRENCIES.some((code) => code === input.currency)) errors.currency = 'Elige una moneda de la lista.';
  if (!input.timezone.trim()) errors.timezone = 'Selecciona una zona horaria.';

  if (!input.sedeName.trim()) errors.sedeName = 'Escribe el nombre de la primera sede.';
  if (!SLUG_PATTERN.test(input.sedeSlug)) {
    errors.sedeSlug = 'El identificador debe usar minúsculas, números y guiones.';
  }

  if (!input.pastorName.trim()) errors.pastorName = 'Escribe el nombre del pastor.';
  if (!isEmail(input.pastorEmail)) errors.pastorEmail = 'Escribe un correo pastoral válido.';

  if (!input.adminName.trim()) errors.adminName = 'Escribe tu nombre.';
  if (!isEmail(input.adminEmail)) errors.adminEmail = 'Escribe un correo válido para tu usuario.';
  if (input.adminPassword.length < 8) {
    errors.adminPassword = 'La contraseña debe tener al menos 8 caracteres.';
  }
  if (input.adminPassword !== input.adminPasswordConfirm) {
    errors.adminPasswordConfirm = 'Las contraseñas no coinciden.';
  }

  return errors;
}
