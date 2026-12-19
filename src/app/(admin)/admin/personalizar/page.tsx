import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaSiteImageRepository } from '@/features/site/data/site-image-repository';
import { PrismaSiteSettingsRepository } from '@/features/site/data/site-settings-repository';
import { SiteImagesManager } from '@/features/site/presentation/site-images-manager';
import { SiteSettingsForm } from '@/features/site/presentation/site-settings-form';
import { Card } from '@/components/ui/card';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminPersonalizarPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  if (!AuthorizationService.can(user, 'manageSettings', null)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para personalizar el sitio.
      </Card>
    );
  }

  const settings = await new PrismaSiteSettingsRepository().find();
  if (!settings) redirect('/setup');
  const images = await new PrismaSiteImageRepository().list();

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <header className="flex min-w-0 flex-col gap-gutter-xs">
        <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">
          Personalizar sitio público
        </h1>
        <p className="min-w-0 break-words text-body-md text-ink-2">
          Estos datos aparecen en /web y en cada página de sede. Guarda para publicarlos al instante.
        </p>
      </header>
      <SiteSettingsForm settings={settings} />
      <SiteImagesManager images={images} />
      <Card className="p-gutter-md text-body-sm text-ink-2">
        No hay cuenta bancaria global ni pasarela de pago: las ofrendas se organizan por sede.
      </Card>
    </div>
  );
}
