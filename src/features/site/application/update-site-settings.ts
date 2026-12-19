import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { logoExtension, validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import { randomUUID } from 'node:crypto';
import type { SiteSettingsRepository } from '../data/site-settings-repository';
import { validateSiteSettings, type SiteSettings, type SiteSettingsInput } from '../domain/site-settings';

export type UpdateSiteSettingsResult =
  | { status: 'ok'; settings: SiteSettings }
  | { status: 'invalid' | 'forbidden'; error: string };

export interface SiteSettingsDependencies {
  settings: SiteSettingsRepository;
  storage: FileStorageRepository;
}

export async function updateSiteSettings(
  user: SessionUser | null,
  input: SiteSettingsInput,
  logo: LogoFile | null,
  dependencies: SiteSettingsDependencies,
): Promise<UpdateSiteSettingsResult> {
  if (!AuthorizationService.can(user, 'manageSettings', null)) {
    return { status: 'forbidden', error: 'No tienes permiso para personalizar el sitio.' };
  }

  const parsed = validateSiteSettings(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const logoError = validateLogo(logo);
  if (logoError) return { status: 'invalid', error: logoError };

  const current = await dependencies.settings.find();
  if (!current) return { status: 'invalid', error: 'No hay configuración de la iglesia.' };
  const previousLogoKey = current.logoKey;

  let uploaded: { key: string; mime: string; size: number } | null = null;
  if (logo) {
    uploaded = {
      key: `logos/${randomUUID()}.${logoExtension(logo.mime)}`,
      mime: logo.mime,
      size: logo.size,
    };
    await dependencies.storage.put(uploaded.key, logo.bytes, logo.mime);
  }

  const next: SiteSettings = {
    ...current,
    ...parsed.fields,
    phone: parsed.fields.phone || null,
    logoKey: uploaded?.key ?? current.logoKey,
    logoMime: uploaded?.mime ?? current.logoMime,
    logoSize: uploaded?.size ?? current.logoSize,
  };

  try {
    await dependencies.settings.update(next);
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar. Inténtalo de nuevo.' };
  }

  if (uploaded && previousLogoKey && previousLogoKey !== uploaded.key) {
    await dependencies.storage.delete(previousLogoKey).catch(() => undefined);
  }

  return { status: 'ok', settings: next };
}
