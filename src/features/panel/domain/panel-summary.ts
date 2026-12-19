export type PanelScope = { kind: 'global' } | { kind: 'sede'; sedeId: string };

export type PanelRole = 'SUPERADMIN' | 'ADMIN' | 'PASTOR' | 'VIEWER';

export interface PanelAdmin {
  id: string;
  name: string;
  email: string;
  role: PanelRole;
  isSuperadmin: boolean;
}

export interface PanelChurchIdentity {
  name: string;
  currency: string;
  timezone: string;
  contactEmail: string;
  phone: string | null;
  logoKey: string | null;
}

export interface PanelSedeIdentity {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  city: string | null;
  address: string | null;
  pastorName: string;
  pastorEmail: string;
}

export interface PanelMetric {
  id: string;
  label: string;
  value: string;
  note: string;
  isDemo: boolean;
}

export interface PanelSettingItem {
  id: string;
  label: string;
  value: string;
  state: 'active' | 'upcoming';
}

export interface PanelChartMonth {
  label: string;
  tithes: number;
  offerings: number;
  campaigns: number;
}

export interface PanelSummary {
  scope: PanelScope;
  church: PanelChurchIdentity;
  sede: PanelSedeIdentity | null;
  sedes: PanelSedeIdentity[];
  metrics: PanelMetric[];
  admins: PanelAdmin[];
  settings: PanelSettingItem[];
  chartMonths: readonly PanelChartMonth[];
}

export interface PanelCounts {
  sedes: number;
  users: number;
}

export interface PanelDemoCopy {
  label: string;
  value: string;
}

const REAL_DATA_NOTE = 'Datos reales de tu instalación';

export function scopeUserFilter(scope: PanelScope): { sedeId: string | null } {
  return scope.kind === 'global' ? { sedeId: null } : { sedeId: scope.sedeId };
}

function demoMetric(id: string, label: string, demo: PanelDemoCopy): PanelMetric {
  return { id, label, value: demo.value, note: `Cifra ilustrativa · ${demo.label}`, isDemo: true };
}

export function buildPanelMetrics(
  scope: PanelScope,
  counts: PanelCounts,
  demo: PanelDemoCopy,
): PanelMetric[] {
  const users: PanelMetric = {
    id: 'users',
    label: scope.kind === 'global' ? 'Usuarios' : 'Usuarios de la sede',
    value: String(counts.users),
    note: scope.kind === 'global' ? 'Solo usuarios globales' : 'Asignados a esta sede',
    isDemo: false,
  };

  if (scope.kind === 'sede') {
    return [
      users,
      demoMetric('events', 'Eventos', demo),
      demoMetric('projects', 'Proyectos', demo),
      demoMetric('donations', 'Donaciones', demo),
    ];
  }

  return [
    {
      id: 'sedes',
      label: 'Sedes',
      value: String(counts.sedes),
      note: REAL_DATA_NOTE,
      isDemo: false,
    },
    users,
    demoMetric('posts', 'Publicaciones', demo),
    demoMetric('sermons', 'Prédicas', demo),
  ];
}

export function buildPanelSettings(
  church: PanelChurchIdentity,
  sede: PanelSedeIdentity | null,
): PanelSettingItem[] {
  const settings: PanelSettingItem[] = [];

  if (sede) {
    settings.push({ id: 'sede', label: 'Sede', value: sede.name, state: 'active' });
    settings.push({
      id: 'location',
      label: 'Ubicación',
      value: sede.location ?? 'Sin ubicación registrada',
      state: 'active',
    });
    if (sede.city) {
      settings.push({ id: 'city', label: 'Ciudad', value: sede.city, state: 'active' });
    }
    if (sede.address) {
      settings.push({ id: 'address', label: 'Dirección', value: sede.address, state: 'active' });
    }
    settings.push({ id: 'pastor', label: 'Pastor', value: sede.pastorName, state: 'active' });
    settings.push({
      id: 'pastor-email',
      label: 'Correo del pastor',
      value: sede.pastorEmail,
      state: 'active',
    });
    settings.push({ id: 'currency', label: 'Moneda', value: church.currency, state: 'active' });
    settings.push({
      id: 'bank-account',
      label: 'Cuentas bancarias',
      value: 'Se configura para esta sede próximamente',
      state: 'upcoming',
    });
    return settings;
  }

  settings.push({ id: 'name', label: 'Nombre de la iglesia', value: church.name, state: 'active' });
  settings.push({ id: 'currency', label: 'Moneda', value: church.currency, state: 'active' });
  settings.push({ id: 'timezone', label: 'Zona horaria', value: church.timezone, state: 'active' });
  settings.push({
    id: 'contact-email',
    label: 'Correo de contacto',
    value: church.contactEmail,
    state: 'active',
  });
  if (church.phone) {
    settings.push({ id: 'phone', label: 'Teléfono', value: church.phone, state: 'active' });
  }
  settings.push({
    id: 'bank-account',
    label: 'Cuentas bancarias',
    value: 'Se configuran por sede próximamente',
    state: 'upcoming',
  });
  return settings;
}
