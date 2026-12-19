'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import type { LogoFile } from '@/features/setup/domain/logo';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { createSede } from '../application/create-sede';
import { updateSede } from '../application/update-sede';
import { PrismaSedeRepository } from '../data/sede-repository';

export interface SedeActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SEDE_STATE: SedeActionState = { error: null, success: null };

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

function revalidateSedeViews(): void {
  revalidatePath('/admin/sedes');
  revalidatePath('/(admin)/admin/sedes/[slug]', 'page');
  revalidatePath('/admin/panel');
  revalidatePath('/(public)/web/[sede]', 'page');
  revalidatePath('/web');
}

export async function createSedeAction(
  _previous: SedeActionState,
  formData: FormData,
): Promise<SedeActionState> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!AuthorizationService.can(user, 'manageSedes', null)) {
    return { error: 'No tienes permiso para gestionar sedes.', success: null };
  }

  const result = await createSede(
    user,
    {
      name: text(formData, 'name'),
      slug: text(formData, 'slug'),
      location: text(formData, 'location'),
      city: text(formData, 'city'),
      address: text(formData, 'address'),
      pastorName: text(formData, 'pastorName'),
      pastorEmail: text(formData, 'pastorEmail'),
      isMain: formData.get('isMain') === 'on',
    },
    await readLogo(formData),
    {
      sedes: new PrismaSedeRepository(),
      storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
    },
  );

  if (result.status !== 'ok') return { error: result.error, success: null };
  revalidateSedeViews();
  return { error: null, success: `Sede “${result.sede.name}” creada.` };
}

export async function updateSedeAction(
  _previous: SedeActionState,
  formData: FormData,
): Promise<SedeActionState> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!AuthorizationService.can(user, 'manageSedes', null)) {
    return { error: 'No tienes permiso para gestionar sedes.', success: null };
  }

  const result = await updateSede(
    user,
    {
      sedeId: text(formData, 'sedeId'),
      name: text(formData, 'name'),
      slug: text(formData, 'slug'),
      location: text(formData, 'location'),
      city: text(formData, 'city'),
      address: text(formData, 'address'),
      pastorName: text(formData, 'pastorName'),
      pastorEmail: text(formData, 'pastorEmail'),
      isMain: formData.get('isMain') === 'on',
      removeLogo: formData.get('removeLogo') === 'on',
    },
    await readLogo(formData),
    {
      sedes: new PrismaSedeRepository(),
      storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
    },
  );

  if (result.status !== 'ok') return { error: result.error, success: null };
  revalidateSedeViews();
  return { error: null, success: `Sede “${result.sede.name}” actualizada.` };
}
