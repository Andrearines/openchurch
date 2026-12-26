import {
  buildDonationChart,
  buildPanelMetrics,
  buildPanelSettings,
  type PanelAdmin,
  type PanelChartMonth,
  type PanelChurchIdentity,
  type PanelCounts,
  type PanelSedeIdentity,
  type PanelScope,
  type PanelSummary,
} from '../domain/panel-summary';

export const churchFixture: PanelChurchIdentity = {
  name: 'Iglesia Gracia',
  currency: 'USD',
  timezone: 'America/Bogota',
  contactEmail: 'hola@gracia.org',
  phone: '+57 300 123 4567',
  logoKey: 'logos/gracia.png',
};

export const sedeFixture: PanelSedeIdentity = {
  id: 'sede-principal',
  name: 'Templo Principal',
  slug: 'templo-principal',
  location: 'Bogotá',
  city: 'Bogotá',
  address: 'Calle 1 # 2-3',
  pastorName: 'Ana Pérez',
  pastorEmail: 'pastor@gracia.org',
};

export const superadminFixture: PanelAdmin = {
  id: 'user-global',
  name: 'Luis Gómez',
  email: 'admin@gracia.org',
  role: 'SUPERADMIN',
  isSuperadmin: true,
};

export const sedeUserFixture: PanelAdmin = {
  id: 'user-sede',
  name: 'María Ruiz',
  email: 'maria@gracia.org',
  role: 'ADMIN',
  isSuperadmin: false,
};

export const fixedNow = new Date('2026-12-15T12:00:00Z');

export const baseCountsFixture: PanelCounts = {
  sedes: 1,
  users: 1,
  posts: 2,
  sermons: 1,
  events: 2,
  projects: 1,
  confirmedDonations: { count: 1, totalAmount: 50 },
};

export const emptyChartMonthsFixture: readonly PanelChartMonth[] = buildDonationChart(
  [],
  churchFixture.timezone,
  fixedNow,
);

export function makeChartMonths(count: number, totalAmount: number): readonly PanelChartMonth[] {
  if (count === 0) return emptyChartMonthsFixture;
  return buildDonationChart(
    [{ amount: totalAmount, confirmedAt: new Date('2026-12-10T15:00:00Z') }],
    churchFixture.timezone,
    fixedNow,
  );
}

export function makeSummary(
  overrides: Partial<PanelSummary> = {},
  countOverrides: Partial<PanelCounts> = {},
): PanelSummary {
  const scope: PanelScope = overrides.scope ?? { kind: 'global' };
  const church = overrides.church ?? churchFixture;
  const sede =
    overrides.sede !== undefined ? overrides.sede : scope.kind === 'sede' ? sedeFixture : null;
  const counts: PanelCounts = {
    ...baseCountsFixture,
    ...countOverrides,
    confirmedDonations: {
      ...baseCountsFixture.confirmedDonations,
      ...countOverrides.confirmedDonations,
    },
  };
  const admins = scope.kind === 'sede' ? [sedeUserFixture] : [superadminFixture];

  return {
    scope,
    church,
    sede,
    sedes:
      overrides.sedes ??
      (sede ? [sede] : counts.sedes > 0 ? [sedeFixture] : []),
    metrics: overrides.metrics ?? buildPanelMetrics(scope, counts, church.currency),
    admins: overrides.admins ?? admins,
    settings: overrides.settings ?? buildPanelSettings(church, sede),
    chartMonths:
      overrides.chartMonths ??
      makeChartMonths(counts.confirmedDonations.count, counts.confirmedDonations.totalAmount),
  };
}
