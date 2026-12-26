import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { randomUUID } from 'node:crypto';
import type { SiteImageRepository } from '../data/site-image-repository';
import {
  siteImageObjectKey,
  validateSiteImageUpload,
  type SiteImage,
  type SiteImageUploadInput,
} from '../domain/site-image';

export interface SiteImageDependencies {
  images: SiteImageRepository;
  storage: FileStorageRepository;
}

export type UploadSiteImageResult =
  | { status: 'ok'; image: SiteImage }
  | { status: 'invalid' | 'forbidden'; error: string };

export async function uploadSiteImage(
  user: SessionUser | null,
  scope: string | null,
  input: SiteImageUploadInput,
  dependencies: SiteImageDependencies,
): Promise<UploadSiteImageResult> {
  if (!AuthorizationService.can(user, 'manageSettings', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para personalizar el sitio.' };
  }

  const parsed = validateSiteImageUpload(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const settingsId = await dependencies.images.findSettingsId();
  if (!settingsId) return { status: 'invalid', error: 'No hay configuración de la iglesia.' };

  const { file, slot, alt } = parsed.fields;
  const current = await dependencies.images.listBySlot(slot, scope);
  const objectKey = siteImageObjectKey(randomUUID(), file.mime);

  try {
    await dependencies.storage.put(objectKey, file.bytes, file.mime);
  } catch {
    return { status: 'invalid', error: 'No se pudo subir la imagen. Inténtalo de nuevo.' };
  }

  try {
    const image = await dependencies.images.create({
      settingsId,
      sedeId: scope,
      slot,
      objectKey,
      mime: file.mime,
      size: file.size,
      alt,
      position: current.length,
    });
    return { status: 'ok', image };
  } catch {
    await dependencies.storage.delete(objectKey).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar la imagen. Inténtalo de nuevo.' };
  }
}
