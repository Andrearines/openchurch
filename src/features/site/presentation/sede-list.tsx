import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import type { PublicSede } from '../domain/public-site';
import { publicSedeLocation, publicSedeUrl } from '../domain/public-site';
import Link from 'next/link';

export function SedeList({ sedes }: { sedes: readonly PublicSede[] }) {
  return (
    <section id="sedes" className="flex flex-col gap-gutter-md" aria-labelledby="sedes-title">
      <SectionHeader
        id="sedes-title"
        title="Nuestras sedes"
        count={sedes.length}
        description="Cada comunidad tiene su propio lugar y su pastor."
      />
      {sedes.length === 0 ? (
        <Card className="p-gutter-lg text-body-md text-ink-2">
          Todavía no hay sedes publicadas. Estamos preparando este espacio con calma.
        </Card>
      ) : (
        <ul className="grid gap-gutter-md md:grid-cols-2">
          {sedes.map((sede) => (
            <li key={sede.id} className="min-w-0">
              <Link
                href={publicSedeUrl(sede)}
                className="flex h-full min-w-0 flex-col gap-gutter-sm rounded-md border border-line bg-surface p-gutter-lg transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
                  <h3 className="min-w-0 break-words font-display text-headline-md text-ink">
                    {sede.name}
                  </h3>
                  <Badge tone="tertiary" className="shrink-0">{sede.pastorName}</Badge>
                </div>
                <p className="min-w-0 break-words text-body-sm text-ink-2">
                  {publicSedeLocation(sede)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
