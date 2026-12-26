'use client';

import { Card } from '@/components/ui/card';
import { SITE_IMAGE_SLOT_CATALOG, groupAdminSiteImages, type SiteImage } from '../domain/site-image';
import { SiteImageSlot } from './site-image-slot';

export const SEDE_EMPTY_GALLERY_NOTE =
  'Esta galería no tiene imágenes propias; se muestran las imágenes globales como respaldo hasta que añadas una aquí.';

interface SiteImagesManagerProps {
  images: readonly SiteImage[];
  scope?: 'global' | 'sede';
  sedeName?: string;
}

export function SiteImagesManager({ images, scope = 'global', sedeName }: SiteImagesManagerProps) {
  const galleries = groupAdminSiteImages(images);
  const isSede = scope === 'sede';
  const heading = isSede ? 'Imágenes de esta sede' : 'Imágenes del sitio';
  const description = isSede
    ? `Galerías propias de ${sedeName ?? 'esta sede'}. Si una galería no tiene imágenes propias, se muestran las globales como respaldo. La primera imagen ordenada es la portada de su sección; el resto queda lista para los carruseles.`
    : 'Seis galerías globales: son las del sitio general y el respaldo de las sedes que aún no tienen imágenes propias en una galería. La primera imagen ordenada es la portada de su sección; el resto queda lista para los carruseles.';

  return (
    <section aria-labelledby="site-images-title" className="flex min-w-0 flex-col gap-gutter-md">
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <h2 id="site-images-title" className="font-display text-headline-lg text-ink">
          {heading}
        </h2>
        <p className="min-w-0 break-words text-body-md text-ink-2">{description}</p>
      </div>
      {SITE_IMAGE_SLOT_CATALOG.map((slot) => (
        <Card key={slot.slot} className="min-w-0 overflow-hidden p-gutter-md">
          <SiteImageSlot
            slot={slot}
            images={galleries[slot.slot]}
            emptyNote={isSede ? SEDE_EMPTY_GALLERY_NOTE : undefined}
          />
        </Card>
      ))}
    </section>
  );
}
