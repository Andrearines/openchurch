import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { PrismaSedeSiteSettingsRepository } from '@/features/site/data/sede-site-settings-repository';
import { PrismaSiteImageRepository } from '@/features/site/data/site-image-repository';
import { PrismaSiteSettingsRepository } from '@/features/site/data/site-settings-repository';
import { SedeSiteSettingsForm } from '@/features/site/presentation/sede-site-settings-form';
import { SiteImagesManager } from '@/features/site/presentation/site-images-manager';
import { SiteSettingsForm } from '@/features/site/presentation/site-settings-form';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminPersonalizarPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scopeId = scopeSedeId(resolution.scope);

  if (!AuthorizationService.can(user, 'manageSettings', scopeId)) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No tienes permiso para personalizar el sitio.
      </Card>
    );
  }

  if (scopeId === null) {
    const settings = await new PrismaSiteSettingsRepository().find();
    if (!settings) redirect('/setup');
    const images = await new PrismaSiteImageRepository().list(null);

    return (
      <div className="flex min-w-0 flex-col gap-gutter-lg">
        <PageHeader
          title="Personalizar sitio público · Global"
          description="Estos datos globales aparecen en /web y como respaldo en cada sede. Guarda para publicarlos al instante."
        />
        <SiteSettingsForm key="settings-global" settings={settings} />
        <SiteImagesManager key="images-global" images={images} scope="global" />
        <Card className="p-gutter-md text-body-sm text-ink-2">
          No hay cuenta bancaria global ni pasarela de pago: las ofrendas se organizan por sede.
        </Card>
      </div>
    );
  }

  const sedeName = resolution.scope.kind === 'sede' ? resolution.scope.name : '';
  const [settings, images] = await Promise.all([
    new PrismaSedeSiteSettingsRepository().find(scopeId),
    new PrismaSiteImageRepository().list(scopeId),
  ]);
  if (!settings) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2">
        No encontramos esa sede.
      </Card>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title={`Personalizar sitio público · ${sedeName}`}
        description="Personaliza el nombre visible, el contacto y las galerías de esta sede. Guarda para publicarlos al instante."
      />
      <Card className="p-gutter-md text-body-sm text-ink-2">
        El logo, la moneda y la zona horaria son globales y solo los cambia el superadministrador.
      </Card>
      <SedeSiteSettingsForm key={`settings-${scopeId}`} settings={settings} sedeName={sedeName} />
      <SiteImagesManager
        key={`images-${scopeId}`}
        images={images}
        scope="sede"
        sedeName={sedeName}
      />
    </div>
  );
}
