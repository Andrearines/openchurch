import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getChurchBrand, getSuperadminName } from '@/features/setup/data/site-read-repository';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { AppShell } from '@/features/shell/presentation/app-shell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const [brand, userName, resolution] = await Promise.all([
    getChurchBrand(),
    getSuperadminName(),
    resolveScopeFromRequest(),
  ]);
  if (!brand) redirect('/setup');

  return (
    <AppShell
      churchName={brand.name}
      logoUrl={brand.logoKey ? `/api/assets/${brand.logoKey}` : null}
      userName={userName}
      scope={resolution.scope}
      allowedScopes={resolution.allowed}
    >
      {children}
    </AppShell>
  );
}
