import { DEMO_DATA_LABEL, DEMO_METRIC_VALUE, DEMO_MONTHS } from '@/data/demo/panel';
import {
  buildPanelMetrics,
  buildPanelSettings,
  type PanelAdmin,
  type PanelChurchIdentity,
  type PanelSedeIdentity,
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

export function makeSummary(overrides: Partial<PanelSummary> = {}): PanelSummary {
  const scope = overrides.scope ?? { kind: 'global' as const };
  const church = overrides.church ?? churchFixture;
  const sede = overrides.sede !== undefined ? overrides.sede : scope.kind === 'sede' ? sedeFixture : null;
  const counts = scope.kind === 'sede' ? { sedes: 0, users: 1 } : { sedes: 1, users: 1 };
  const admins = scope.kind === 'sede' ? [sedeUserFixture] : [superadminFixture];

  return {
    scope,
    church,
    sede,
    sedes: overrides.sedes ?? (sede ? [sede] : [sedeFixture]),
    metrics: buildPanelMetrics(scope, counts, { label: DEMO_DATA_LABEL, value: DEMO_METRIC_VALUE }),
    admins,
    settings: overrides.settings ?? buildPanelSettings(church, sede),
    chartMonths: DEMO_MONTHS,
    ...overrides,
  };
}
