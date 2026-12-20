import { getPublicSite } from '@/features/site/application/get-public-site';
import { ContactFooter } from '@/features/site/presentation/contact-footer';
import { PublicNavBar } from '@/features/site/presentation/public-nav-bar';
import { publicLogoUrl } from '@/features/site/domain/public-site';
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebLayout({ children }: { children: ReactNode }) {
  const site = await getPublicSite();
  if (!site) redirect('/setup');

  return (
    <div className="flex min-h-screen flex-col bg-background text-ink">
      <PublicNavBar name={site.name} logoUrl={publicLogoUrl(site.logoKey)} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-gutter-lg py-gutter-xl">
        {children}
      </main>
      <ContactFooter
        name={site.name}
        contactEmail={site.contactEmail}
        phone={site.phone}
      />
    </div>
  );
}
