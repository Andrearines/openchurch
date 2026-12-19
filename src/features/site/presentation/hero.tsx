import { Badge } from '@/components/ui/badge';
import Link from 'next/link';

export function Hero({ name, sedeCount }: { name: string; sedeCount: number }) {
  return (
    <section className="flex flex-col gap-gutter-md">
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
    </section>
  );
}
