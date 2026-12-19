import { Card } from '@/components/ui/card';
import Link from 'next/link';

export default function SedeNotFound() {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <Card className="flex min-w-0 flex-col gap-gutter-sm p-gutter-lg">
        <h1 className="font-display text-headline-lg text-ink">No encontramos esta sede</h1>
        <p className="text-body-md text-ink-2">
          Puede que el enlace haya cambiado. Te invitamos a volver al sitio global.
        </p>
        <Link
          href="/web"
          className="w-fit rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Volver al sitio global
        </Link>
      </Card>
    </div>
  );
}
