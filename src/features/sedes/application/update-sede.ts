import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import type { SedeRepository } from '../data/sede-repository';
import type { Sede, SedeWriteData } from '../domain/sede';
import { sedeLogoKey, validateSedeFields, type SedeInput, type SedeResult } from './create-sede';

export interface UpdateSedeInput extends SedeInput {
  sedeId: string;
  removeLogo: boolean;
}

export async function updateSede(
  user: SessionUser | null,
  input: UpdateSedeInput,
  logo: LogoFile | null,
  dependencies: {
    sedes: SedeRepository;
    storage: FileStorageRepository;
  },
): Promise<SedeResult> {
  if (!AuthorizationService.can(user, 'manageSedes', null)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar sedes.' };
  }

  const parsed = validateSedeFields(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };
  const { fields } = parsed;

  const current = await dependencies.sedes.findById(input.sedeId);
  if (!current) return { status: 'invalid', error: 'No se encontró la sede.' };

  const logoError = validateLogo(logo);
  if (logoError) return { status: 'invalid', error: logoError };

  const other = await dependencies.sedes.findBySlug(fields.slug);
  if (other && other.id !== input.sedeId) {
    return { status: 'duplicate', error: 'Ya existe una sede con ese identificador.' };
  }

  let uploadedKey: string | null = null;
  const uploaded = logo
    ? {
        key: sedeLogoKey(fields.slug, logo.mime),
        mime: logo.mime,
        size: logo.size,
        bytes: logo.bytes,
      }
    : null;
  if (uploaded) {
    await dependencies.storage.put(uploaded.key, uploaded.bytes, uploaded.mime);
    uploadedKey = uploaded.key;
  }

  const keepCurrentLogo = !uploaded && !input.removeLogo;
  const data: SedeWriteData = {
    ...fields,
    logoKey: uploaded?.key ?? (keepCurrentLogo ? current.logoKey : null),
    logoMime: uploaded?.mime ?? (keepCurrentLogo ? current.logoMime : null),
    logoSize: uploaded?.size ?? (keepCurrentLogo ? current.logoSize : null),
  };

  let updated: Sede;
  try {
    updated = await dependencies.sedes.transaction(async (repository) => {
      if (data.isMain) await repository.clearMain();
      return repository.update(input.sedeId, data);
    });
  } catch {
    if (uploadedKey) await dependencies.storage.delete(uploadedKey).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar la sede. Inténtalo de nuevo.' };
  }

  if (uploadedKey && current.logoKey && current.logoKey !== uploadedKey) {
    await dependencies.storage.delete(current.logoKey).catch(() => undefined);
  }
  if (!uploaded && input.removeLogo && current.logoKey) {
    await dependencies.storage.delete(current.logoKey).catch(() => undefined);
  }

  return { status: 'ok', sede: updated };
}
