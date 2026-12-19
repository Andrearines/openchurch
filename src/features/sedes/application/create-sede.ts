import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { logoExtension, validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import type { SedeRepository } from '../data/sede-repository';
import type { Sede, SedeWriteData } from '../domain/sede';
import { SlugService } from '../domain/slug';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const slugService = new SlugService();

export interface SedeInput {
  name: string;
  slug: string;
  location: string;
  city: string;
  address: string;
  pastorName: string;
  pastorEmail: string;
  isMain: boolean;
}

export type SedeResult =
  | { status: 'ok'; sede: Sede }
  | { status: 'invalid' | 'duplicate' | 'forbidden'; error: string };

export interface SedeDependencies {
  sedes: SedeRepository;
  storage: FileStorageRepository;
}

interface SedeFields {
  name: string;
  slug: string;
  location: string | null;
  city: string | null;
  address: string | null;
  pastorName: string;
  pastorEmail: string;
  isMain: boolean;
}

export function validateSedeFields(
  input: SedeInput,
): { fields: SedeFields } | { error: string } {
  const name = input.name.trim();
  const slug = slugService.normalize(input.slug || input.name);
  const pastorName = input.pastorName.trim();
  const pastorEmail = input.pastorEmail.trim();

  if (!name) return { error: 'Escribe el nombre de la sede.' };
  if (!slugService.isValid(slug)) {
    return { error: 'El identificador debe usar minúsculas, números y guiones.' };
  }
  if (!pastorName) return { error: 'Escribe el nombre del pastor.' };
  if (!EMAIL_PATTERN.test(pastorEmail)) return { error: 'Escribe un correo pastoral válido.' };

  return {
    fields: {
      name,
      slug,
      location: input.location.trim() || null,
      city: input.city.trim() || null,
      address: input.address.trim() || null,
      pastorName,
      pastorEmail,
      isMain: input.isMain,
    },
  };
}

export function sedeLogoKey(slug: string, mime: string): string {
  return `sedes/${slug}/logo.${logoExtension(mime)}`;
}

async function uploadLogo(
  logo: LogoFile | null,
  slug: string,
  storage: FileStorageRepository,
): Promise<{ logoKey: string; logoMime: string; logoSize: number } | null> {
  if (!logo) return null;
  const logoKey = sedeLogoKey(slug, logo.mime);
  await storage.put(logoKey, logo.bytes, logo.mime);
  return { logoKey, logoMime: logo.mime, logoSize: logo.size };
}

export async function createSede(
  user: SessionUser | null,
  input: SedeInput,
  logo: LogoFile | null,
  dependencies: SedeDependencies,
): Promise<SedeResult> {
  if (!AuthorizationService.can(user, 'manageSedes', null)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar sedes.' };
  }

  const parsed = validateSedeFields(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };
  const { fields } = parsed;

  const logoError = validateLogo(logo);
  if (logoError) return { status: 'invalid', error: logoError };

  if (await dependencies.sedes.findBySlug(fields.slug)) {
    return { status: 'duplicate', error: 'Ya existe una sede con ese identificador.' };
  }

  const uploaded = await uploadLogo(logo, fields.slug, dependencies.storage);
  const data: SedeWriteData = {
    ...fields,
    logoKey: uploaded?.logoKey ?? null,
    logoMime: uploaded?.logoMime ?? null,
    logoSize: uploaded?.logoSize ?? null,
  };

  try {
    const sede = await dependencies.sedes.transaction(async (repository) => {
      if (data.isMain) await repository.clearMain();
      return repository.create(data);
    });
    return { status: 'ok', sede };
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.logoKey).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar la sede. Inténtalo de nuevo.' };
  }
}
