import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { BrandMark } from '@/features/shell/presentation/brand-mark';
import type { PanelSummary } from '../domain/panel-summary';
import { AdminList } from './admin-list';
import { MonthlyChart } from './monthly-chart';
import { SedesList } from './sedes-list';
import { SettingsList } from './settings-list';
import { StatTile } from './stat-tile';
import { StatusCard, type StatusCardFact } from './status-card';

function statusFacts(summary: PanelSummary): StatusCardFact[] {
  const { church, sede } = summary;
  if (sede) {
    return [
      { label: 'Pastor', value: sede.pastorName },
      { label: 'Ubicación', value: sede.location ?? sede.city ?? 'Sin registrar' },
      { label: 'Moneda', value: church.currency, numeric: true },
    ];
  }
  return [
    { label: 'Moneda', value: church.currency, numeric: true },
    { label: 'Zona horaria', value: church.timezone },
  ];
}

function identityCopy(summary: PanelSummary): { eyebrow: string; title: string; detail: string } {
  const { church, sede } = summary;
  if (sede) {
    return {
      eyebrow: `${church.name} · Panel de sede`,
      title: `${sede.name} forma parte de ${church.name}`,
      detail: `Pastor ${sede.pastorName} · ${sede.pastorEmail}`,
    };
  }
  return {
    eyebrow: `${church.name} · Panel activo`,
    title: 'Tu iglesia ya está publicada en este servidor',
    detail: `Contacto ${church.contactEmail}${church.phone ? ` · ${church.phone}` : ''}`,
  };
}

function donationCopy(summary: PanelSummary): string {
  return summary.scope.kind === 'global'
    ? 'Las donaciones se organizan por sede y se registran con el número de cuenta bancaria de cada comunidad. Cada sede configurará su cuenta cuando esa funcionalidad esté disponible.'
    : 'Las ofrendas de esta sede se registrarán con el número de cuenta bancaria de la comunidad. La configuración de la cuenta llegará próximamente.';
}

export function PanelDashboard({ summary }: { summary: PanelSummary }) {
  const { church, sede } = summary;
  const heading = sede ? `Panel de ${sede.name}` : `Panel de ${church.name}`;
  const logoUrl = church.logoKey ? `/api/assets/${church.logoKey}` : null;
  const identity = identityCopy(summary);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-xl">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <Badge tone="primary" className="w-fit shrink-0">
            {sede ? 'Panel de sede' : 'Panel global'}
          </Badge>
          <h1 className="min-w-0 break-words font-display text-display-lg text-ink">{heading}</h1>
          <p className="min-w-0 break-words text-body-md text-ink-2">
            {sede
              ? `Pastor ${sede.pastorName} · ${sede.pastorEmail}`
              : `Moneda ${church.currency} · Zona horaria ${church.timezone}`}
          </p>
        </div>
        <Card className="shrink-0 p-gutter-md">
          <BrandMark name={sede ? sede.name : church.name} logoUrl={logoUrl} size={48} />
        </Card>
      </header>

      <StatusCard facts={statusFacts(summary)} />

      <Card className="flex min-w-0 w-full flex-col gap-gutter-xs overflow-hidden p-gutter-lg">
        <p className="min-w-0 break-words text-label-md text-primary">{identity.eyebrow}</p>
        <h2 className="min-w-0 break-words font-headline text-headline-md text-ink">
          {identity.title}
        </h2>
        <p className="min-w-0 break-all text-body-md text-ink-2">{identity.detail}</p>
      </Card>

      <section className="flex min-w-0 flex-col gap-gutter-md">
        <SectionHeader
          title="Indicadores"
          description="Cifras reales de este ámbito. Si aún no hay registros, añade el primero."
        />
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
          {summary.metrics.map((metric) => (
            <StatTile key={metric.id} metric={metric} />
          ))}
        </div>
      </section>

      {summary.scope.kind === 'global' ? (
        <SedesList sedes={summary.sedes} showAllHref="/admin/sedes" />
      ) : null}

      <MonthlyChart months={summary.chartMonths} currency={church.currency} />

      <AdminList admins={summary.admins} />
      <SettingsList settings={summary.settings} />

      <Card className="flex min-w-0 flex-col gap-gutter-sm p-gutter-lg">
        <h2 className="font-display text-headline-md text-ink">Donaciones</h2>
        <p className="min-w-0 break-words text-body-md text-ink-2">{donationCopy(summary)}</p>
      </Card>
    </div>
  );
}
