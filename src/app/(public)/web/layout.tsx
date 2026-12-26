import { getPublicSite } from '@/features/site/application/get-public-site';
import { PublicSiteChrome } from '@/features/site/presentation/public-site-chrome';
import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function WebLayout({ children }: { children: ReactNode }) {
  const site = await getPublicSite();
  if (!site) redirect('/setup');

  return <PublicSiteChrome site={site}>{children}</PublicSiteChrome>;
}
