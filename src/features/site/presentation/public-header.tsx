import { BrandMark } from '@/features/shell/presentation/brand-mark';
import Link from 'next/link';

export function PublicHeader({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
        <Link href="/web" aria-label={`Inicio de ${name}`} className="min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <BrandMark name={name} logoUrl={logoUrl} />
        </Link>
        <nav aria-label="Sitio público" className="flex flex-wrap items-center gap-gutter-md text-body-md text-ink-2">
          <Link href="/web" className="transition-colors duration-state-change ease-state-change hover:text-primary">
            Inicio
          </Link>
          <Link href="/web#sedes" className="transition-colors duration-state-change ease-state-change hover:text-primary">
            Sedes
          </Link>
          <Link href="/web/ofrendar" className="transition-colors duration-state-change ease-state-change hover:text-primary">
            Ofrendas
          </Link>
        </nav>
      </div>
    </header>
  );
}
