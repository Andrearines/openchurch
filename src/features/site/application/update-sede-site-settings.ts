import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { SedeSiteSettingsRepository } from '../data/sede-site-settings-repository';
import {
  validateSedeSiteSettings,
  type SedeSiteSettings,
  type SedeSiteSettingsInput,
} from '../domain/sede-site-settings';

export type UpdateSedeSiteSettingsResult =
  | { status: 'ok'; settings: SedeSiteSettings }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface SedeSiteSettingsDependencies {
  settings: SedeSiteSettingsRepository;
}

export async function updateSedeSiteSettings(
  user: SessionUser | null,
  sedeId: string,
  input: SedeSiteSettingsInput,
  dependencies: SedeSiteSettingsDependencies,
): Promise<UpdateSedeSiteSettingsResult> {
  if (!AuthorizationService.can(user, 'manageSettings', sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso para personalizar el sitio.' };
  }

  const parsed = validateSedeSiteSettings(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  const current = await dependencies.settings.find(sedeId);
  if (!current) return { status: 'notfound', error: 'No encontramos esa sede.' };

  try {
    await dependencies.settings.update(sedeId, parsed.fields);
  } catch {
    return { status: 'invalid', error: 'No se pudo guardar. Inténtalo de nuevo.' };
  }

  return { status: 'ok', settings: { sedeId, ...parsed.fields } };
}
