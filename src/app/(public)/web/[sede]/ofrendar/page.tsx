import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { getActiveAccounts } from '@/features/donations/application/get-active-accounts';
import { accountTypeLabel } from '@/features/donations/domain/bank-account';
import { DonationForm } from '@/features/donations/presentation/donation-form';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import {
  getPublicSiteForSede,
  getSiteImageGalleries,
} from '@/features/site/application/get-public-site';
import { firstSiteImage } from '@/features/site/domain/site-image';
import { SiteImageFrame } from '@/features/site/presentation/site-image-frame';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedeOfrendarPage({
  params,
}: {
  params: Promise<{ sede: string }>;
}) {
  const { sede: slug } = await params;
  const [site, church] = await Promise.all([
    getPublicSiteForSede(slug),
    getChurchBrand(),
  ]);
  if (!site) notFound();

  const [accounts, galleries] = await Promise.all([
    getActiveAccounts(site.sede.id),
    getSiteImageGalleries(site.sede.id),
  ]);
  const currency = church?.currency ?? 'USD';

  return (
    <div className="flex flex-col gap-section">
      <SiteImageFrame
        image={firstSiteImage(galleries.giving)}
        label="Imagen de ofrendas"
        className="aspect-[21/9] w-full"
      />
      <section className="flex flex-col gap-gutter-sm">
        <Badge tone="secondary" className="w-fit">Ofrendas</Badge>
        <h1 className="font-display text-headline-lg text-ink">
          Ofrendas en {site.sede.name}
        </h1>
        <p className="max-w-2xl text-body-md text-ink-2">
          Puedes acompañar a esta comunidad con una transferencia a sus cuentas bancarias. La
          iglesia confirmará tu ofrenda; no hay cobro online.
        </p>
      </section>

      {accounts.length === 0 ? (
        <Card className="p-gutter-lg text-body-md text-ink-2">
          Esta sede todavía no ha publicado cuentas bancarias. Vuelve pronto.
        </Card>
      ) : (
        <ul className="flex flex-col gap-gutter-md">
          {accounts.map((account) => (
            <li key={account.id} className="min-w-0">
              <Card className="flex min-w-0 flex-wrap items-start justify-between gap-gutter-md p-gutter-lg">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h2 className="font-display text-headline-md text-ink">{account.bankName}</h2>
                    {account.isPrimary ? <Badge tone="primary">Principal</Badge> : null}
                  </div>
                  <p className="text-body-sm text-ink-2">{accountTypeLabel(account.accountType)}</p>
                  <p className="mt-gutter-sm text-label-md text-ink-2">Número de cuenta</p>
                  <p className="break-all text-body-lg tabular-nums text-ink">
                    {account.accountNumber}
                  </p>
                  <p className="mt-gutter-sm text-body-sm text-ink-2">
                    Titular: {account.holder} · Moneda: {currency}
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {accounts.length > 0 ? (
        <DonationForm sedeSlug={slug} accounts={accounts} currency={currency} />
      ) : null}

      <p className="text-body-sm text-ink-2">
        Transferencia bancaria solamente: sin cobro con tarjeta ni pasarelas de pago.
      </p>

      <Link
        href={`/web/${site.sede.slug}`}
        className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
      >
        Volver a {site.sede.name}
      </Link>
    </div>
  );
}
