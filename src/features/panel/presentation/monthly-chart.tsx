import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { DEMO_DATA_LABEL } from '@/data/demo/panel';
import type { PanelChartMonth } from '../domain/panel-summary';

const SERIES = [
  { key: 'tithes', label: 'Diezmos', color: 'bg-primary' },
  { key: 'offerings', label: 'Ofrendas libres', color: 'bg-secondary' },
  { key: 'campaigns', label: 'Campañas', color: 'bg-tertiary' },
] as const;

interface MonthlyChartProps {
  months: readonly PanelChartMonth[];
  title?: string;
}

export function MonthlyChart({ months, title = 'Aportes por mes' }: MonthlyChartProps) {
  return (
    <Card className="flex min-w-0 w-full flex-col gap-gutter-lg overflow-hidden p-gutter-lg">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h2 className="font-display text-headline-md text-ink">{title}</h2>
            <Badge tone="secondary">{DEMO_DATA_LABEL}</Badge>
          </div>
          <p className="text-body-sm text-ink-2">
            Ilustración de doce meses; las cifras se conectarán con las donaciones por sede.
          </p>
        </div>
        <ul className="flex flex-wrap items-center gap-gutter-md">
          {SERIES.map((series) => (
            <li key={series.key} className="inline-flex items-center gap-1.5 text-label-md text-ink">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-sm ${series.color}`} />
              {series.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0 overflow-x-auto">
        <div
          role="img"
          aria-label="Gráfico mensual de ejemplo con diezmos, ofrendas libres y campañas"
          className="grid min-w-[640px] grid-cols-12 items-end gap-2 border-b border-line pb-gutter-sm"
        >
          {months.map((month) => (
            <div key={month.label} className="flex h-48 flex-col items-center justify-end gap-gutter-xs">
              <div aria-hidden="true" className="flex h-36 w-full items-end gap-0.5">
                {SERIES.map((series) => (
                  <span
                    key={series.key}
                    className={`flex-1 rounded-t-sm ${series.color}`}
                    style={{ height: `${month[series.key]}%` }}
                  />
                ))}
              </div>
              <span className="text-label-sm text-ink-2">{month.label}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
