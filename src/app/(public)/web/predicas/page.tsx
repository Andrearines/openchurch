import { SectionHeader } from '@/components/ui/section-header';
import { getPublishedSermons } from '@/features/sermons/application/get-published-sermons';
import { SermonCard } from '@/features/sermons/presentation/sermon-card';
import { SermonsEmptyState } from '@/features/sermons/presentation/sermons-empty-state';

export const dynamic = 'force-dynamic';

export default async function WebPredicasPage() {
  const sermons = await getPublishedSermons(null);

  return (
    <div className="flex flex-col gap-section">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-display text-headline-lg text-ink">Prédicas</h1>
        <p className="text-body-md text-ink-2">
          Escucha los mensajes de la Palabra compartidos por la comunidad.
        </p>
      </header>
      <section className="flex flex-col gap-gutter-md">
        <SectionHeader title="Prédicas publicadas" count={sermons.length} />
        {sermons.length === 0 ? (
          <SermonsEmptyState />
        ) : (
          <ul className="grid gap-gutter-md md:grid-cols-2">
            {sermons.map((sermon) => (
              <li key={sermon.id} className="min-w-0">
                <SermonCard sermon={sermon} href={`/web/predicas/${sermon.slug}`} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
