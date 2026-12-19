import { DEMO_DATA_LABEL, DEMO_METRIC_VALUE, DEMO_MONTHS } from '@/data/demo/panel';
import type { ActiveScope } from '@/features/shell/domain/active-scope';
import {
  PrismaPanelSummaryRepository,
  type PanelSummaryRepository,
} from '../data/panel-summary-repository';
import {
  buildPanelMetrics,
  buildPanelSettings,
  type PanelScope,
  type PanelSedeIdentity,
  type PanelSummary,
} from '../domain/panel-summary';

export async function getPanelSummary(
  scope: PanelScope,
  repository: PanelSummaryRepository = new PrismaPanelSummaryRepository(),
): Promise<PanelSummary | null> {
  const [church, sede] = await Promise.all([
    repository.findChurchSettings(),
    scope.kind === 'sede' ? repository.findSedeById(scope.sedeId) : Promise.resolve(null),
  ]);

  if (!church) return null;
  if (scope.kind === 'sede' && !sede) return null;

  const users = await repository.countUsers(scope);
  const sedeList = scope.kind === 'global' ? await repository.listSedes() : [];
  const sedes = scope.kind === 'global' ? await repository.countSedes() : 0;
  const admins = await repository.findAdmins(scope);

  return {
    scope,
    church,
    sede,
    sedes: sedeList,
    metrics: buildPanelMetrics(
      scope,
      { sedes, users },
      { label: DEMO_DATA_LABEL, value: DEMO_METRIC_VALUE },
    ),
    admins,
    settings: buildPanelSettings(church, sede),
    chartMonths: DEMO_MONTHS,
  };
}

export function toPanelScope(scope: ActiveScope): PanelScope {
  return scope.kind === 'global' ? { kind: 'global' } : { kind: 'sede', sedeId: scope.sedeId };
}

export async function getPanelSummaryForActiveScope(
  scope: ActiveScope,
  repository: PanelSummaryRepository = new PrismaPanelSummaryRepository(),
): Promise<PanelSummary | null> {
  return getPanelSummary(toPanelScope(scope), repository);
}

export async function getSedesIndex(
  scope: PanelScope = { kind: 'global' },
  repository: PanelSummaryRepository = new PrismaPanelSummaryRepository(),
): Promise<PanelSedeIdentity[]> {
  return repository.listSedes(scope);
}

export async function getPanelSummaryForSedeSlug(
  slug: string,
  repository: PanelSummaryRepository = new PrismaPanelSummaryRepository(),
): Promise<PanelSummary | null> {
  const sede = await repository.findSedeBySlug(slug);
  if (!sede) return null;

  return getPanelSummary({ kind: 'sede', sedeId: sede.id }, repository);
}
