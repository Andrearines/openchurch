import { formatAmount } from '@/features/donations/domain/donation';

export type PanelScope = { kind: 'global' } | { kind: 'sede'; sedeId: string };

export type PanelMetricId =
  | 'sedes'
  | 'users'
  | 'posts'
  | 'sermons'
  | 'events'
  | 'projects'
  | 'donations';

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
  id: PanelMetricId;
  label: string;
  value: string;
  note: string;
  count: number;
}

export interface PanelSettingItem {
  id: string;
  label: string;
  value: string;
  state: 'active' | 'upcoming';
}

export interface PanelChartMonth {
  key: string;
  label: string;
  total: number;
  count: number;
}

export interface PanelDonationAmount {
  amount: number;
  confirmedAt: Date | null;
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
  posts: number;
  sermons: number;
  events: number;
  projects: number;
  confirmedDonations: {
    count: number;
    totalAmount: number;
  };
}

const REAL_DATA_NOTE = 'Datos reales de tu instalación';

const MONTH_LABELS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

export function scopeUserFilter(scope: PanelScope): { sedeId: string | null } {
  return scope.kind === 'global' ? { sedeId: null } : { sedeId: scope.sedeId };
}

export function summarizeConfirmedDonations(
  donations: readonly PanelDonationAmount[],
): { count: number; totalAmount: number } {
  return {
    count: donations.length,
    totalAmount: donations.reduce((sum, donation) => sum + donation.amount, 0),
  };
}

function monthKeyInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value ?? '0000';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  return `${year}-${month}`;
}

function buildMonthWindow(now: Date, timezone: string): PanelChartMonth[] {
  const currentKey = monthKeyInTimezone(now, timezone);
  const [yearPart, monthPart] = currentKey.split('-');
  const endYear = Number(yearPart);
  const endMonthIndex = Number(monthPart) - 1;
  const months: PanelChartMonth[] = [];

  for (let offset = 11; offset >= 0; offset -= 1) {
    const cursor = new Date(Date.UTC(endYear, endMonthIndex - offset, 15));
    const year = cursor.getUTCFullYear();
    const monthIndex = cursor.getUTCMonth();
    months.push({
      key: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
      label: MONTH_LABELS[monthIndex],
      total: 0,
      count: 0,
    });
  }

  return months;
}

export function buildDonationChart(
  donations: readonly PanelDonationAmount[],
  timezone: string,
  now: Date,
): PanelChartMonth[] {
  const months = buildMonthWindow(now, timezone);
  const byKey = new Map(months.map((month) => [month.key, month]));

  for (const donation of donations) {
    if (!donation.confirmedAt) continue;
    const month = byKey.get(monthKeyInTimezone(donation.confirmedAt, timezone));
    if (!month) continue;
    month.total += donation.amount;
    month.count += 1;
  }

  return months;
}

export function buildPanelMetrics(
  scope: PanelScope,
  counts: PanelCounts,
  currency: string,
): PanelMetric[] {
  const users: PanelMetric = {
    id: 'users',
    label: scope.kind === 'global' ? 'Usuarios' : 'Usuarios de la sede',
    value: String(counts.users),
    note: scope.kind === 'global' ? 'Solo usuarios globales' : 'Asignados a esta sede',
    count: counts.users,
  };

  if (scope.kind === 'sede') {
    return [
      users,
      {
        id: 'events',
        label: 'Eventos',
        value: String(counts.events),
        note: 'Compartidos con esta sede · incluye cancelados',
        count: counts.events,
      },
      {
        id: 'projects',
        label: 'Proyectos',
        value: String(counts.projects),
        note: 'Proyectos de esta sede',
        count: counts.projects,
      },
      {
        id: 'donations',
        label: 'Donaciones',
        value: String(counts.confirmedDonations.count),
        note: `Total confirmado: ${formatAmount(counts.confirmedDonations.totalAmount, currency)} · Solo confirmadas`,
        count: counts.confirmedDonations.count,
      },
    ];
  }

  return [
    {
      id: 'sedes',
      label: 'Sedes',
      value: String(counts.sedes),
      note: REAL_DATA_NOTE,
      count: counts.sedes,
    },
    users,
    {
      id: 'posts',
      label: 'Publicaciones',
      value: String(counts.posts),
      note: 'Solo publicaciones globales · incluye borradores',
      count: counts.posts,
    },
    {
      id: 'sermons',
      label: 'Prédicas',
      value: String(counts.sermons),
      note: 'Solo prédicas globales · incluye borradores',
      count: counts.sermons,
    },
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
