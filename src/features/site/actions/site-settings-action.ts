'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import type { LogoFile } from '@/features/setup/domain/logo';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { updateSiteSettings } from '../application/update-site-settings';
import { PrismaSiteSettingsRepository } from '../data/site-settings-repository';

export interface SiteSettingsActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SETTINGS_STATE: SiteSettingsActionState = { error: null, success: null };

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

export async function updateSiteSettingsAction(
  _previous: SiteSettingsActionState,
  formData: FormData,
): Promise<SiteSettingsActionState> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!AuthorizationService.can(user, 'manageSettings', null)) {
    return { error: 'No tienes permiso para personalizar el sitio.', success: null };
  }

  const result = await updateSiteSettings(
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

  if (result.status !== 'ok') return { error: result.error, success: null };

  revalidatePath('/admin/personalizar');
  revalidatePath('/web');
  revalidatePath('/(public)/web/[sede]', 'page');

  return { error: null, success: 'Los cambios ya están publicados.' };
}
