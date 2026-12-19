import { AlreadyInstalledError } from '../domain/errors';
import type { FieldErrors, InstallInput } from '../domain/install-input';
import { validateInstallInput } from '../domain/install-input';
import type { LogoFile } from '../domain/logo';
import { validateLogo } from '../domain/logo';
import { completeSetup, type SetupDependencies } from './complete-setup';

export type SubmitSetupResult =
  | { status: 'ok' }
  | { status: 'invalid'; errors: FieldErrors }
  | { status: 'already-installed' }
  | { status: 'error'; message: string };

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

export function readInstallInput(formData: FormData): InstallInput {
  return {
    churchName: text(formData, 'churchName'),
    contactEmail: text(formData, 'contactEmail'),
    phone: text(formData, 'phone'),
    currency: text(formData, 'currency'),
    timezone: text(formData, 'timezone'),
    sedeName: text(formData, 'sedeName'),
    sedeSlug: text(formData, 'sedeSlug'),
    location: text(formData, 'location'),
    pastorName: text(formData, 'pastorName'),
    pastorEmail: text(formData, 'pastorEmail'),
    adminName: text(formData, 'adminName'),
    adminEmail: text(formData, 'adminEmail'),
    adminPassword: text(formData, 'adminPassword'),
    adminPasswordConfirm: text(formData, 'adminPasswordConfirm'),
  };
}

async function readLogo(formData: FormData): Promise<{ logo: LogoFile | null; error: string | null }> {
  const value = formData.get('logo');
  if (!(value instanceof File) || value.size === 0) {
    return { logo: null, error: null };
  }
  return {
    logo: {
      fileName: value.name,
      mime: value.type,
      size: value.size,
      bytes: new Uint8Array(await value.arrayBuffer()),
    },
    error: null,
  };
}

export async function submitSetup(
  formData: FormData,
  dependencies: SetupDependencies,
): Promise<SubmitSetupResult> {
  const input = readInstallInput(formData);
  const errors = validateInstallInput(input);

  const { logo, error: readError } = await readLogo(formData);
  if (readError) {
    errors.logo = readError;
  } else {
    const logoError = validateLogo(logo);
    if (logoError) errors.logo = logoError;
  }

  if (Object.keys(errors).length > 0) {
    return { status: 'invalid', errors };
  }

  if (await dependencies.installRepository.isInstalled()) {
    return { status: 'already-installed' };
  }

  try {
    await completeSetup(input, logo, dependencies);
    return { status: 'ok' };
  } catch (error) {
    if (error instanceof AlreadyInstalledError) {
      return { status: 'already-installed' };
    }
    return {
      status: 'error',
      message: 'No se pudo completar la instalación. Comprueba la conexión e inténtalo de nuevo.',
    };
  }
}
