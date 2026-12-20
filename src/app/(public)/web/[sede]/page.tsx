import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  getPublicSiteForSede,
  getSiteImageGalleries,
} from '@/features/site/application/get-public-site';
import { type CarouselImage } from '@/components/ui/image-carousel';
import { publicLogoUrl, publicSedeLocation } from '@/features/site/domain/public-site';
import { Hero } from '@/features/site/presentation/hero';
import { SectionLinks } from '@/features/site/presentation/section-links';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebSedePage({
  params,
}: {
  params: Promise<{ sede: string }>;
}) {
  const { sede: slug } = await params;
  const [site, galleries] = await Promise.all([
    getPublicSiteForSede(slug),
    getSiteImageGalleries(),
  ]);
  if (!site) notFound();

  const { sede } = site;
  const logoUrl = publicLogoUrl(sede.logoKey);

  const heroSlides: readonly CarouselImage[] = galleries.hero.map((image) => ({
    id: image.id,
    url: image.url,
    alt: image.alt,
  }));

  return (
    <div className="flex flex-col gap-section">
      <Hero name={sede.name} sedeCount={0} slides={heroSlides} />

      <section aria-label="Información de la sede" className="grid gap-gutter-md md:grid-cols-2">
        <Card className="flex min-w-0 flex-col gap-gutter-sm p-gutter-lg">
          <Badge tone="primary" className="w-fit">Sede</Badge>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={`Logo de ${sede.name}`}
              className="h-16 w-16 rounded border border-line object-cover"
            />
          ) : null}
          <p className="min-w-0 break-words text-body-md text-ink">
            {publicSedeLocation(sede)}
          </p>
        </Card>
        <Card className="flex min-w-0 flex-col gap-gutter-sm p-gutter-lg">
          <h2 className="font-display text-headline-md text-ink">Nuestro pastor</h2>
          <p className="min-w-0 break-words text-body-md text-ink">{sede.pastorName}</p>
          <p className="min-w-0 break-all text-body-sm text-ink-2">{sede.pastorEmail}</p>
        </Card>
      </section>

      <SectionLinks
        blogHref={`/web/${sede.slug}/blog`}
        sermonHref={`/web/${sede.slug}/predicas`}
        eventHref={`/web/${sede.slug}/eventos`}
        projectHref={`/web/${sede.slug}/proyectos`}
        galleries={galleries}
      />

      <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
        <Link
          href={`/web/${sede.slug}/ofrendar`}
          className="w-fit rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Ofrendar a esta sede
        </Link>
        <Link
          href="/web"
          className="w-fit text-label-lg text-primary transition-colors duration-state-change ease-state-change hover:underline"
        >
          Volver al sitio global
        </Link>
      </div>
    </div>
  );
}
