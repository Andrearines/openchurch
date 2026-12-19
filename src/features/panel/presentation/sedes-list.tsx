import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import type { PanelSedeIdentity } from '../domain/panel-summary';

interface SedesListProps {
  sedes: readonly PanelSedeIdentity[];
  showAllHref?: string;
}

function sedeLocation(sede: PanelSedeIdentity): string {
  return sede.location ?? sede.city ?? sede.address ?? 'Sin ubicación registrada';
}

export function SedesList({ sedes, showAllHref }: SedesListProps) {
  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader
        title="Sedes"
        count={sedes.length}
        description="Cada comunidad tiene su propio panel, pastor y agenda."
      />
      {sedes.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Todavía no hay sedes registradas.
        </Card>
      ) : (
        <ul className="grid min-w-0 gap-gutter-md md:grid-cols-2">
          {sedes.map((sede) => (
            <li key={sede.id} className="min-w-0">
              <Link
                href={`/admin/sedes/${sede.slug}`}
                className="flex min-w-0 flex-col gap-gutter-xs rounded-md border border-line bg-surface p-gutter-md transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="min-w-0 truncate text-title-md text-ink" title={sede.name}>
                    {sede.name}
                  </span>
                  <span className="shrink-0 text-label-md text-primary">Abrir panel</span>
                </span>
                <span className="min-w-0 break-words text-body-sm text-ink-2">
                  {sedeLocation(sede)} · {sede.pastorName}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {showAllHref ? (
        <Link
          href={showAllHref}
          className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
        >
          Ver todas las sedes
        </Link>
      ) : null}
    </section>
  );
}
