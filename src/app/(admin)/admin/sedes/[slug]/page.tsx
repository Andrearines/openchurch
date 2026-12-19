import { getPanelSummaryForActiveScope } from '@/features/panel/application/get-panel-summary';
import { PanelDashboard } from '@/features/panel/presentation/panel-dashboard';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminSedePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const resolution = await resolveScopeFromRequest(slug);
  if (resolution.error === 'forbidden' || resolution.scope.kind !== 'sede') notFound();

  const summary = await getPanelSummaryForActiveScope(resolution.scope);
  if (!summary) notFound();

  return <PanelDashboard summary={summary} />;
}
