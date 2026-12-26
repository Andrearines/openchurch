import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { formatAmount } from '@/features/donations/domain/donation';
import type { PanelChartMonth } from '../domain/panel-summary';

interface MonthlyChartProps {
  months: readonly PanelChartMonth[];
  currency: string;
  title?: string;
}

const DEFAULT_TITLE = 'Donaciones confirmadas por mes';

const ACTION_LINK_CLASS =
  'inline-flex min-h-11 items-center text-body-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

function monthTitle(month: PanelChartMonth, currency: string): string {
  const label = month.count === 1 ? 'donación confirmada' : 'donaciones confirmadas';
  return `${month.label}: ${formatAmount(month.total, currency)} · ${month.count} ${label}`;
}

export function MonthlyChart({ months, currency, title = DEFAULT_TITLE }: MonthlyChartProps) {
  const hasData = months.some((month) => month.count > 0);

  if (!hasData) {
    return (
      <EmptyState
        title="Aún no hay donaciones confirmadas en los últimos 12 meses"
        description="Cuando confirmes la primera ofrenda, verás aquí su evolución mensual. Solo se muestran donaciones confirmadas."
        action={
          <Link href="/admin/donaciones" className={ACTION_LINK_CLASS}>
            Ver donaciones
          </Link>
        }
      />
    );
  }

  const periodTotal = months.reduce((sum, month) => sum + month.total, 0);
  const maxTotal = Math.max(...months.map((month) => month.total), 1);

  return (
    <Card className="flex min-w-0 w-full flex-col gap-gutter-lg overflow-hidden p-gutter-lg">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <h2 className="font-display text-headline-md text-ink">{title}</h2>
          <p className="min-w-0 break-words text-body-sm text-ink-2">
            Últimos 12 meses · Solo donaciones confirmadas · Moneda {currency}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5 sm:items-end">
          <span className="text-label-sm text-ink-2">Total confirmado del periodo</span>
          <span className="font-display text-title-lg tabular-nums text-ink">
            {formatAmount(periodTotal, currency)}
          </span>
        </div>
      </div>

      <div className="min-w-0 overflow-x-auto">
        <div
          role="img"
          aria-label={`Gráfico de donaciones confirmadas por mes en los últimos 12 meses en ${currency}`}
          className="grid min-w-[640px] grid-cols-12 items-end gap-2 border-b border-line pb-gutter-sm"
        >
          {months.map((month) => (
            <div
              key={month.key}
              title={monthTitle(month, currency)}
              className="flex h-48 min-w-0 flex-col items-center justify-end gap-gutter-xs"
            >
              <div aria-hidden="true" className="flex h-36 w-full items-end">
                <span
                  className="w-full rounded-t-sm bg-primary"
                  style={{ height: `${Math.round((month.total / maxTotal) * 100)}%` }}
                />
              </div>
              <span className="text-label-sm text-ink-2">{month.label}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
