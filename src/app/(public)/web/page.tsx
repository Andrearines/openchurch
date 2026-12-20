import {
  getPublicSite,
  getSiteImageGalleries,
} from '@/features/site/application/get-public-site';
import { type CarouselImage } from '@/components/ui/image-carousel';
import { Hero } from '@/features/site/presentation/hero';
import { SectionLinks } from '@/features/site/presentation/section-links';
import { SedeList } from '@/features/site/presentation/sede-list';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebHomePage() {
  const [site, galleries] = await Promise.all([getPublicSite(), getSiteImageGalleries()]);
  if (!site) redirect('/setup');

  const heroSlides: readonly CarouselImage[] = galleries.hero.map((image) => ({
    id: image.id,
    url: image.url,
    alt: image.alt,
  }));

  return (
    <div className="flex flex-col gap-section">
      <Hero name={site.name} sedeCount={site.sedes.length} slides={heroSlides} />
      <SectionLinks
        blogHref="/web/blog"
        sermonHref="/web/predicas"
        eventHref="/web/eventos"
        projectHref="/web/proyectos"
        galleries={galleries}
      />
      <SedeList sedes={site.sedes} />
    </div>
  );
}
