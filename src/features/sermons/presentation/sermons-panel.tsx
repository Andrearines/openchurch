import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { sermonAudioUrl, type Sermon } from '../domain/sermon';
import Link from 'next/link';

export function SermonsPanel({
  sermons,
  scopeLabel,
  canEdit,
}: {
  sermons: readonly Sermon[];
  scopeLabel: string;
  canEdit: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <section className="flex min-w-0 flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <SectionHeader
            title="Prédicas"
            count={sermons.length}
            description={`Ámbito: ${scopeLabel}. Los borradores no son públicos.`}
          />
          {canEdit ? (
            <Link
              href="/admin/predicas/nuevo"
              className="w-fit rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Nueva prédica
            </Link>
          ) : null}
        </div>

        {sermons.length === 0 ? (
          <Card className="p-gutter-md text-body-md text-ink-2">
            Todavía no hay prédicas en este ámbito.
          </Card>
        ) : (
          <ul className="flex min-w-0 flex-col gap-gutter-sm">
            {sermons.map((sermon) => (
              <li key={sermon.id} className="min-w-0">
                <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md">
                  <div className="min-w-0 flex-1">
                    <p className="min-w-0 break-words text-title-md text-ink">{sermon.title}</p>
                    <p className="min-w-0 break-words text-body-sm text-ink-2">
                      {sermon.speaker} · {sermon.passage}
                    </p>
                    <a
                      href={sermonAudioUrl(sermon)}
                      className="break-all text-body-sm text-primary hover:underline"
                    >
                      Escuchar audio
                    </a>
                  </div>
                  <div className="flex shrink-0 items-center gap-gutter-sm">
                    {sermon.status === 'published' ? (
                      <Badge tone="neutral" className="bg-success text-on-success">Publicada</Badge>
                    ) : (
                      <Badge tone="primary">Pendiente</Badge>
                    )}
                    {canEdit ? (
                      <Link
                        href={`/admin/predicas/${sermon.id}/editar`}
                        className="rounded border border-line bg-surface px-3 py-2 text-label-md text-ink transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        Editar
                      </Link>
                    ) : null}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
