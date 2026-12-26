import type { ActiveScope } from '@/features/shell/domain/active-scope';
import {
  PrismaPanelSummaryRepository,
  type PanelSummaryRepository,
} from '../data/panel-summary-repository';
import {
  buildDonationChart,
  buildPanelMetrics,
  buildPanelSettings,
  summarizeConfirmedDonations,
  type PanelCounts,
  type PanelScope,
  type PanelSedeIdentity,
  type PanelSummary,
} from '../domain/panel-summary';

export async function getPanelSummary(
  scope: PanelScope,
  repository: PanelSummaryRepository = new PrismaPanelSummaryRepository(),
  now: Date = new Date(),
): Promise<PanelSummary | null> {
  const [church, sede] = await Promise.all([
    repository.findChurchSettings(),
    scope.kind === 'sede' ? repository.findSedeById(scope.sedeId) : Promise.resolve(null),
  ]);

  if (!church) return null;
  if (scope.kind === 'sede' && !sede) return null;

  if (scope.kind === 'global') {
    const [users, sedeList, sedes, admins, posts, sermons, confirmed] = await Promise.all([
      repository.countUsers(scope),
      repository.listSedes(),
      repository.countSedes(),
      repository.findAdmins(scope),
      repository.countPosts(scope),
      repository.countSermons(scope),
      repository.listConfirmedDonations(scope),
    ]);
    const counts: PanelCounts = {
      sedes,
      users,
      posts,
      sermons,
      events: 0,
      projects: 0,
      confirmedDonations: summarizeConfirmedDonations(confirmed),
    };

    return {
      scope,
      church,
      sede: null,
      sedes: sedeList,
      metrics: buildPanelMetrics(scope, counts, church.currency),
      admins,
      settings: buildPanelSettings(church, sede),
      chartMonths: buildDonationChart(confirmed, church.timezone, now),
    };
  }

  const [users, admins, events, projects, confirmed] = await Promise.all([
    repository.countUsers(scope),
    repository.findAdmins(scope),
    repository.countEvents(scope),
    repository.countProjects(scope),
    repository.listConfirmedDonations(scope),
  ]);
  const counts: PanelCounts = {
    sedes: 0,
    users,
    posts: 0,
    sermons: 0,
    events,
    projects,
    confirmedDonations: summarizeConfirmedDonations(confirmed),
  };

  return {
    scope,
    church,
    sede,
    sedes: [],
    metrics: buildPanelMetrics(scope, counts, church.currency),
    admins,
    settings: buildPanelSettings(church, sede),
    chartMonths: buildDonationChart(confirmed, church.timezone, now),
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
