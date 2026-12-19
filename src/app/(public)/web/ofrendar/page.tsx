import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getPublicSite } from '@/features/site/application/get-public-site';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebOfrendarPage() {
  const site = await getPublicSite();
  if (!site) redirect('/setup');

  return (
    <div className="flex flex-col gap-section">
      <section className="flex flex-col gap-gutter-sm">
        <Badge tone="secondary" className="w-fit">Ofrendas</Badge>
        <h1 className="font-display text-headline-lg text-ink">Ofrendas por sede</h1>
        <p className="max-w-2xl text-body-md text-ink-2">
          Las ofrendas se organizan por sede. Elige tu comunidad para ver sus cuentas bancarias y
          cómo acompañarla con una transferencia.
        </p>
      </section>

      <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
        <h2 className="font-display text-headline-md text-ink">Elige una sede</h2>
        {site.sedes.length === 0 ? (
          <p className="text-body-md text-ink-2">
            Todavía no hay sedes publicadas. Vuelve pronto.
          </p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {site.sedes.map((sede) => (
              <li key={sede.id} className="min-w-0">
                <Link
                  href={`/web/${sede.slug}/ofrendar`}
                  className="block min-w-0 break-words rounded border border-line bg-surface-2 p-gutter-md text-body-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {sede.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="text-body-sm text-ink-2">
          No hay cuenta bancaria global ni pasarela de pago: cada sede publica las suyas.
        </p>
      </Card>
    </div>
  );
}
