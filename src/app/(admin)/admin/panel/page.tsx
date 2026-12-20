import { PageHeader } from '@/components/ui/page-header';
import { getPanelSummaryForActiveScope } from '@/features/panel/application/get-panel-summary';
import { PanelDashboard } from '@/features/panel/presentation/panel-dashboard';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminPanelPage() {
  const resolution = await resolveScopeFromRequest();
  const summary = await getPanelSummaryForActiveScope(resolution.scope);
  if (!summary) redirect('/setup');

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title="Panel de control"
        description="Resumen real de tu iglesia para el ámbito seleccionado."
      />
      <PanelDashboard summary={summary} />
    </div>
  );
}
