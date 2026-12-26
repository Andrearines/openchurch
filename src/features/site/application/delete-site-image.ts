import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { SiteImage } from '../domain/site-image';
import type { SiteImageDependencies } from './upload-site-image';

export type DeleteSiteImageResult =
  | { status: 'ok'; objectKey: string }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export async function deleteSiteImage(
  user: SessionUser | null,
  scope: string | null,
  id: string,
  dependencies: SiteImageDependencies,
): Promise<DeleteSiteImageResult> {
  if (!AuthorizationService.can(user, 'manageSettings', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para personalizar el sitio.' };
  }

  let removed: SiteImage | null;
  try {
    removed = await dependencies.images.delete(id, scope);
  } catch {
    return { status: 'invalid', error: 'No se pudo retirar la imagen. Inténtalo de nuevo.' };
  }
  if (!removed) return { status: 'notfound', error: 'No encontramos esa imagen.' };

  await dependencies.storage.delete(removed.objectKey).catch(() => undefined);
  return { status: 'ok', objectKey: removed.objectKey };
}
