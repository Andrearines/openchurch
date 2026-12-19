'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import type { SessionUser } from '@/features/auth/domain/session';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { deleteSiteImage } from '../application/delete-site-image';
import { reorderSiteImages } from '../application/reorder-site-images';
import { updateSiteImage } from '../application/update-site-image';
import { uploadSiteImage, type SiteImageDependencies } from '../application/upload-site-image';
import { PrismaSiteImageRepository } from '../data/site-image-repository';
import type { SiteImageFile } from '../domain/site-image';

export interface SiteImageActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SITE_IMAGE_STATE: SiteImageActionState = { error: null, success: null };

const FORBIDDEN = 'No tienes permiso para personalizar el sitio.';

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function imageIds(formData: FormData): string[] {
  return formData.getAll('imageIds').map((value) => String(value));
}

async function readImage(formData: FormData): Promise<SiteImageFile | null> {
  const value = formData.get('image');
  if (!(value instanceof File)) return null;
  return {
    fileName: value.name,
    mime: value.type,
    size: value.size,
    bytes: new Uint8Array(await value.arrayBuffer()),
  };
}

async function authorizedUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  return AuthorizationService.can(user, 'manageSettings', null) ? user : null;
}

function dependencies(): SiteImageDependencies {
  return {
    images: new PrismaSiteImageRepository(),
    storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
  };
}

function revalidateSiteImagePaths(): void {
  revalidatePath('/admin/personalizar');
  revalidatePath('/web');
  revalidatePath('/(public)/web/[sede]', 'page');
  revalidatePath('/web/ofrendar');
  revalidatePath('/(public)/web/[sede]/ofrendar', 'page');
}

function toState(result: { status: string; error?: string }, success: string): SiteImageActionState {
  return result.status === 'ok'
    ? { error: null, success }
    : { error: result.error ?? 'No se pudo completar la acción.', success: null };
}

export async function uploadSiteImageAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const user = await authorizedUser();
  if (!user) return { error: FORBIDDEN, success: null };

  const result = await uploadSiteImage(
    user,
    { file: await readImage(formData), slot: text(formData, 'slot'), alt: text(formData, 'alt') },
    dependencies(),
  );
  if (result.status === 'ok') revalidateSiteImagePaths();
  return toState(result, 'Imagen publicada.');
}

export async function updateSiteImageAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const user = await authorizedUser();
  if (!user) return { error: FORBIDDEN, success: null };

  const result = await updateSiteImage(user, text(formData, 'imageId'), text(formData, 'alt'), dependencies());
  if (result.status === 'ok') revalidateSiteImagePaths();
  return toState(result, 'Descripción actualizada.');
}

export async function reorderSiteImagesAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const user = await authorizedUser();
  if (!user) return { error: FORBIDDEN, success: null };

  const result = await reorderSiteImages(user, text(formData, 'slot'), imageIds(formData), dependencies());
  if (result.status === 'ok') revalidateSiteImagePaths();
  return toState(result, 'Orden guardado.');
}

export async function deleteSiteImageAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const user = await authorizedUser();
  if (!user) return { error: FORBIDDEN, success: null };

  const result = await deleteSiteImage(user, text(formData, 'imageId'), dependencies());
  if (result.status === 'ok') revalidateSiteImagePaths();
  return toState(result, 'Imagen retirada.');
}
