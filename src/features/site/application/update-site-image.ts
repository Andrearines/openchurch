import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import { validateSiteImageAlt, type SiteImage } from '../domain/site-image';
import type { SiteImageDependencies } from './upload-site-image';

export type UpdateSiteImageResult =
  | { status: 'ok'; image: SiteImage }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export async function updateSiteImage(
  user: SessionUser | null,
  scope: string | null,
  id: string,
  alt: string,
  dependencies: SiteImageDependencies,
): Promise<UpdateSiteImageResult> {
  if (!AuthorizationService.can(user, 'manageSettings', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para personalizar el sitio.' };
  }

  const parsed = validateSiteImageAlt(alt);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };

  try {
    const image = await dependencies.images.updateAlt(id, parsed.alt, scope);
    if (!image) return { status: 'notfound', error: 'No encontramos esa imagen.' };
    return { status: 'ok', image };
  } catch {
    return { status: 'invalid', error: 'No se pudo guardar la descripción. Inténtalo de nuevo.' };
  }
}
