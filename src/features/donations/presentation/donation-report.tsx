import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import type { DonationReportView } from '../application/get-donation-reports';
import { formatAmount } from '../domain/donation';

export function DonationReport({ view }: { view: DonationReportView }) {
  const { report, currency, global } = view;

  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader
        title={global ? 'Reporte global' : 'Reporte de la sede'}
        description="Solo donaciones confirmadas; las pendientes no cuentan."
      />
      <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
        <Card className="p-gutter-lg">
          <p className="text-label-md text-ink-2">Donaciones confirmadas</p>
          <p className="font-display text-headline-lg tabular-nums text-ink">
            {report.confirmedCount}
          </p>
        </Card>
        <Card className="p-gutter-lg">
          <p className="text-label-md text-ink-2">Total confirmado</p>
          <p className="font-display text-headline-lg tabular-nums text-ink">
            {formatAmount(report.totalAmount, currency)}
          </p>
        </Card>
      </div>
      {global && report.bySede.length > 0 ? (
        <ul className="flex min-w-0 flex-col gap-gutter-sm">
          {report.bySede.map((entry) => (
            <li key={entry.sedeId}>
              <Card className="flex flex-wrap items-center justify-between gap-gutter-sm p-gutter-md">
                <span className="text-body-md text-ink-2 tabular-nums">{entry.sedeId}</span>
                <span className="text-body-md tabular-nums text-ink">
                  {entry.count} · {formatAmount(entry.total, currency)}
                </span>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
