import { getPanelSummaryForActiveScope } from '@/features/panel/application/get-panel-summary';
import { PanelDashboard } from '@/features/panel/presentation/panel-dashboard';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminPanelPage() {
  const resolution = await resolveScopeFromRequest();
  const summary = await getPanelSummaryForActiveScope(resolution.scope);
  if (!summary) redirect('/setup');

  return <PanelDashboard summary={summary} />;
}
