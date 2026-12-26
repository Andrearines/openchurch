'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import type { SessionUser } from '@/features/auth/domain/session';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidateCmsLayouts } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { deleteSiteImage } from '../application/delete-site-image';
import { reorderSiteImages } from '../application/reorder-site-images';
import { updateSiteImage } from '../application/update-site-image';
import { uploadSiteImage, type SiteImageDependencies } from '../application/upload-site-image';
import { PrismaSiteImageRepository } from '../data/site-image-repository';
import type { SiteImageFile } from '../domain/site-image';
import type { SiteImageActionState } from './site-action-states';

const FORBIDDEN = 'No tienes permiso para personalizar el sitio.';
const SAVE_ERROR = 'No se pudo completar la acción.';
const REVALIDATE_ERROR =
  'La acción se completó, pero no se pudo actualizar el sitio. Recarga la página para ver los cambios.';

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

interface AuthorizedScope {
  user: SessionUser;
  scopeId: string | null;
}

async function authorizedScope(): Promise<AuthorizedScope | null> {
  const resolution = await resolveScopeFromRequest();
  const scopeId = scopeSedeId(resolution.scope);
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user || !AuthorizationService.can(user, 'manageSettings', scopeId)) return null;
  return { user, scopeId };
}

function dependencies(): SiteImageDependencies {
  return {
    images: new PrismaSiteImageRepository(),
    storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
  };
}

function toState(result: { status: string; error?: string }, success: string): SiteImageActionState {
  return result.status === 'ok'
    ? { error: null, success }
    : { error: result.error ?? SAVE_ERROR, success: null };
}

async function mutate(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: SiteImageActionState }> {
  try {
    const result = await operation();
    if (result.status !== 'ok') return { ok: false, state: { error: result.error ?? SAVE_ERROR, success: null } };
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: SAVE_ERROR, success: null } };
  }
}

function revalidateOrError(): SiteImageActionState | null {
  try {
    revalidateCmsLayouts();
    return null;
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { error: REVALIDATE_ERROR, success: null };
  }
}

export async function uploadSiteImageAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const scope = await authorizedScope();
  if (!scope) return { error: FORBIDDEN, success: null };

  const outcome = await mutate(async () =>
    uploadSiteImage(
      scope.user,
      scope.scopeId,
      { file: await readImage(formData), slot: text(formData, 'slot'), alt: text(formData, 'alt') },
      dependencies(),
    ),
  );
  if (!outcome.ok) return outcome.state;

  const revalidationError = revalidateOrError();
  if (revalidationError) return revalidationError;
  return toState({ status: 'ok' }, 'Imagen publicada.');
}

export async function updateSiteImageAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const scope = await authorizedScope();
  if (!scope) return { error: FORBIDDEN, success: null };

  const outcome = await mutate(async () =>
    updateSiteImage(scope.user, scope.scopeId, text(formData, 'imageId'), text(formData, 'alt'), dependencies()),
  );
  if (!outcome.ok) return outcome.state;

  const revalidationError = revalidateOrError();
  if (revalidationError) return revalidationError;
  return toState({ status: 'ok' }, 'Descripción actualizada.');
}

export async function reorderSiteImagesAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const scope = await authorizedScope();
  if (!scope) return { error: FORBIDDEN, success: null };

  const outcome = await mutate(async () =>
    reorderSiteImages(scope.user, scope.scopeId, text(formData, 'slot'), imageIds(formData), dependencies()),
  );
  if (!outcome.ok) return outcome.state;

  const revalidationError = revalidateOrError();
  if (revalidationError) return revalidationError;
  return toState({ status: 'ok' }, 'Orden guardado.');
}

export async function deleteSiteImageAction(
  _previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  const scope = await authorizedScope();
  if (!scope) return { error: FORBIDDEN, success: null };

  const outcome = await mutate(async () =>
    deleteSiteImage(scope.user, scope.scopeId, text(formData, 'imageId'), dependencies()),
  );
  if (!outcome.ok) return outcome.state;

  const revalidationError = revalidateOrError();
  if (revalidationError) return revalidationError;
  return toState({ status: 'ok' }, 'Imagen retirada.');
}
