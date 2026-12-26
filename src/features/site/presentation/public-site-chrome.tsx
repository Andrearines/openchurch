'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { publicLogoUrl, type PublicSite } from '../domain/public-site';
import { resolveSedeSiteTexts } from '../domain/sede-site-settings';
import { ContactFooter } from './contact-footer';
import { PublicNavBar } from './public-nav-bar';

const RESERVED_SEGMENTS = new Set(['blog', 'predicas', 'eventos', 'proyectos', 'ofrendar']);

function sedeSlugFromPath(pathname: string | null): string | null {
  if (!pathname) return null;
  const segments = pathname.split('/').filter(Boolean);
  if (segments[0] !== 'web' || segments.length < 2) return null;
  const slug = segments[1];
  if (RESERVED_SEGMENTS.has(slug)) return null;
  return slug;
}

interface PublicSiteChromeProps {
  site: PublicSite;
  children: ReactNode;
}

export function PublicSiteChrome({ site, children }: PublicSiteChromeProps) {
  const pathname = usePathname();
  const slug = sedeSlugFromPath(pathname);
  const sede = slug ? site.sedes.find((candidate) => candidate.slug === slug) ?? null : null;
  const texts = sede
    ? resolveSedeSiteTexts(sede, {
        name: site.name,
        contactEmail: site.contactEmail,
        phone: site.phone,
      })
    : { name: site.name, contactEmail: site.contactEmail, phone: site.phone };

  return (
    <div className="flex min-h-screen flex-col bg-background text-ink">
      <PublicNavBar name={texts.name} logoUrl={publicLogoUrl(site.logoKey)} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-gutter-lg py-gutter-xl">
        {children}
      </main>
      <ContactFooter
        name={texts.name}
        contactEmail={texts.contactEmail}
        phone={texts.phone}
      />
    </div>
  );
}
