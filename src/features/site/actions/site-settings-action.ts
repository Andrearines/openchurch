'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import type { LogoFile } from '@/features/setup/domain/logo';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidateCmsLayouts } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { updateSiteSettings } from '../application/update-site-settings';
import { PrismaSiteSettingsRepository } from '../data/site-settings-repository';

export interface SiteSettingsActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SETTINGS_STATE: SiteSettingsActionState = { error: null, success: null };

const SAVE_ERROR = 'No se pudo guardar. Inténtalo de nuevo.';

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

async function readLogo(formData: FormData): Promise<LogoFile | null> {
  const value = formData.get('logo');
  if (!(value instanceof File) || value.size === 0) return null;
  return {
    fileName: value.name,
    mime: value.type,
    size: value.size,
    bytes: new Uint8Array(await value.arrayBuffer()),
  };
}

async function mutate(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: SiteSettingsActionState }> {
  try {
    const result = await operation();
    if (result.status !== 'ok') return { ok: false, state: { error: result.error ?? SAVE_ERROR, success: null } };
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: SAVE_ERROR, success: null } };
  }
}

export async function updateSiteSettingsAction(
  _previous: SiteSettingsActionState,
  formData: FormData,
): Promise<SiteSettingsActionState> {
  let outcome: { ok: true } | { ok: false; state: SiteSettingsActionState };

  outcome = await mutate(async () => {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const user = await getCurrentUser(token);
    if (!AuthorizationService.can(user, 'manageSettings', null)) {
      return { status: 'forbidden', error: 'No tienes permiso para personalizar el sitio.' };
    }

    return updateSiteSettings(
      user,
      {
        name: text(formData, 'name'),
        contactEmail: text(formData, 'contactEmail'),
        phone: text(formData, 'phone'),
        currency: text(formData, 'currency'),
        timezone: text(formData, 'timezone'),
      },
      await readLogo(formData),
      {
        settings: new PrismaSiteSettingsRepository(),
        storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
      },
    );
  });

  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: 'Los cambios ya están publicados.' };
}
