import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import {
  firstSiteImage,
  type SiteImageGalleries,
  type SiteImageSlot,
} from '../domain/site-image';
import { SiteImageFrame } from './site-image-frame';
import Link from 'next/link';

const SECTIONS = [
  {
    title: 'Prédicas',
    slot: 'sermons',
    description: 'Los mensajes en audio se publicarán aquí.',
  },
  {
    title: 'Blog',
    slot: 'blog',
    description: 'Artículos y reflexiones de la comunidad.',
  },
  {
    title: 'Eventos',
    slot: 'events',
    description: 'Los próximos encuentros aparecerán en este espacio.',
  },
  {
    title: 'Proyectos',
    slot: 'projects',
    description: 'Las iniciativas y su avance se compartirán aquí.',
  },
] as const satisfies ReadonlyArray<{ title: string; slot: SiteImageSlot; description: string }>;

interface SectionLinksProps {
  blogHref?: string;
  sermonHref?: string;
  eventHref?: string;
  projectHref?: string;
  galleries?: SiteImageGalleries;
}

export function SectionLinks({
  blogHref,
  sermonHref,
  eventHref,
  projectHref,
  galleries,
}: SectionLinksProps) {
  return (
    <section className="flex flex-col gap-gutter-md">
      <SectionHeader
        title="Lo que vendrá"
        description="Estamos preparando estos espacios con calma."
      />
      <div className="grid gap-gutter-md md:grid-cols-2">
        {SECTIONS.map((section) => {
          const href =
            section.slot === 'blog'
              ? blogHref
              : section.slot === 'sermons'
                ? sermonHref
                : section.slot === 'events'
                  ? eventHref
                  : projectHref;
          const badge =
            section.slot === 'blog'
              ? 'Ver artículos'
              : section.slot === 'sermons'
                ? 'Escuchar'
                : section.slot === 'events'
                  ? 'Ver agenda'
                  : 'Ver proyectos';
          const content = (
            <>
              <SiteImageFrame
                image={firstSiteImage(galleries?.[section.slot])}
                label={`Imagen de ${section.title}`}
                className="aspect-[16/9] w-full"
              />
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
                <h3 className="font-display text-headline-md text-ink">{section.title}</h3>
                <Badge tone="secondary" className="shrink-0">
                  {href ? badge : 'Próximamente'}
                </Badge>
              </div>
              <p className="min-w-0 break-words text-body-md text-ink-2">{section.description}</p>
            </>
          );

          return href ? (
            <Link
              key={section.title}
              href={href}
              className="flex min-w-0 flex-col gap-gutter-sm rounded-md border border-line bg-surface p-gutter-lg transition-colors duration-state-change ease-state-change hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {content}
            </Link>
          ) : (
            <Card key={section.title} className="flex min-w-0 flex-col gap-gutter-sm p-gutter-lg">
              {content}
            </Card>
          );
        })}
      </div>
    </section>
  );
}
