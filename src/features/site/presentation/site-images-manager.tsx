'use client';

import { Card } from '@/components/ui/card';
import { SITE_IMAGE_SLOT_CATALOG, groupAdminSiteImages, type SiteImage } from '../domain/site-image';
import { SiteImageSlot } from './site-image-slot';

export function SiteImagesManager({ images }: { images: readonly SiteImage[] }) {
  const galleries = groupAdminSiteImages(images);

  return (
    <section aria-labelledby="site-images-title" className="flex min-w-0 flex-col gap-gutter-md">
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <h2 id="site-images-title" className="font-display text-headline-lg text-ink">
          Imágenes del sitio
        </h2>
        <p className="min-w-0 break-words text-body-md text-ink-2">
          Seis galerías globales compartidas por el sitio general y por cada sede. La primera imagen
          ordenada es la portada de su sección; el resto queda lista para los carruseles.
        </p>
      </div>
      {SITE_IMAGE_SLOT_CATALOG.map((slot) => (
        <Card key={slot.slot} className="min-w-0 overflow-hidden p-gutter-md">
          <SiteImageSlot slot={slot} images={galleries[slot.slot]} />
        </Card>
      ))}
    </section>
  );
}
