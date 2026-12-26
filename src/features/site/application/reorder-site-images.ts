import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import { isSiteImageSlot, validateSiteImageOrder } from '../domain/site-image';
import type { SiteImageDependencies } from './upload-site-image';

export type ReorderSiteImagesResult =
  | { status: 'ok' }
  | { status: 'invalid' | 'forbidden'; error: string };

export async function reorderSiteImages(
  user: SessionUser | null,
  scope: string | null,
  slot: string,
  ids: readonly string[],
  dependencies: SiteImageDependencies,
): Promise<ReorderSiteImagesResult> {
  if (!AuthorizationService.can(user, 'manageSettings', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para personalizar el sitio.' };
  }
  if (!isSiteImageSlot(slot)) return { status: 'invalid', error: 'Esa galería no existe.' };

  const current = await dependencies.images.listBySlot(slot, scope);
  const orderError = validateSiteImageOrder(ids, current);
  if (orderError) return { status: 'invalid', error: orderError };

  try {
    await dependencies.images.reorder(slot, ids, scope);
  } catch {
    return { status: 'invalid', error: 'No se pudo actualizar el orden. Inténtalo de nuevo.' };
  }

  return { status: 'ok' };
}
