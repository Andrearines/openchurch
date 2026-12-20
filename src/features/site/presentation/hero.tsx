import { Badge } from '@/components/ui/badge';
import { ImageCarousel, type CarouselImage } from '@/components/ui/image-carousel';
import Link from 'next/link';

interface HeroProps {
  name: string;
  sedeCount: number;
  slides?: readonly CarouselImage[];
}

export function Hero({ name, sedeCount, slides = [] }: HeroProps) {
  return (
    <section className="grid min-w-0 gap-gutter-md lg:grid-cols-2 lg:items-center">
      <div className="flex min-w-0 flex-col gap-gutter-md">
        <Badge tone="secondary" className="w-fit">Bienvenida</Badge>
        <h1 className="max-w-3xl break-words font-display text-display-lg text-ink">
          {name}
        </h1>
        <p className="max-w-2xl text-body-lg text-ink-2">
          Un lugar para encontrarnos, escuchar la Palabra y acompañarnos en comunidad.
          Conoce nuestras sedes y descubre dónde podemos reunirnos.
        </p>
        <Link
          href="/web#sedes"
          className="w-fit rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {sedeCount > 0 ? 'Ver nuestras sedes' : 'Conocer la comunidad'}
        </Link>
      </div>
      <ImageCarousel images={slides} label={`Imágenes destacadas de ${name}`} className="aspect-[16/9] w-full" />
    </section>
  );
}
