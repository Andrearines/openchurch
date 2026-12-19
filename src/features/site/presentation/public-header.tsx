import { ThemeToggle } from '@/components/ui/theme-toggle';
import { BrandMark } from '@/features/shell/presentation/brand-mark';
import Link from 'next/link';

export function PublicHeader({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-sm">
        <Link
          href="/web"
          aria-label={`Inicio de ${name}`}
          className="inline-flex min-h-11 min-w-0 items-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <BrandMark name={name} logoUrl={logoUrl} />
        </Link>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-gutter-sm">
          <nav
            aria-label="Sitio público"
            className="flex flex-wrap items-center gap-gutter-xs text-body-md text-ink-2"
          >
            <Link
              href="/web"
              className="inline-flex min-h-11 items-center rounded px-2 transition-colors duration-state-change ease-state-change hover:text-primary"
            >
              Inicio
            </Link>
            <Link
              href="/web#sedes"
              className="inline-flex min-h-11 items-center rounded px-2 transition-colors duration-state-change ease-state-change hover:text-primary"
            >
              Sedes
            </Link>
            <Link
              href="/web/ofrendar"
              className="inline-flex min-h-11 items-center rounded px-2 transition-colors duration-state-change ease-state-change hover:text-primary"
            >
              Ofrendas
            </Link>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
