import type { PanelChartMonth } from '@/features/panel/domain/panel-summary';

export const DEMO_DATA_LABEL = 'Datos de ejemplo';
export const DEMO_METRIC_VALUE = '—';

/** Cifras ilustrativas para módulos sin tabla todavía; nunca se presentan como reales. */
export const DEMO_MONTHS: readonly PanelChartMonth[] = [
  { label: 'Ene', tithes: 55, offerings: 30, campaigns: 20 },
  { label: 'Feb', tithes: 60, offerings: 35, campaigns: 25 },
  { label: 'Mar', tithes: 65, offerings: 32, campaigns: 30 },
  { label: 'Abr', tithes: 58, offerings: 40, campaigns: 28 },
  { label: 'May', tithes: 70, offerings: 38, campaigns: 34 },
  { label: 'Jun', tithes: 74, offerings: 42, campaigns: 36 },
  { label: 'Jul', tithes: 68, offerings: 36, campaigns: 32 },
  { label: 'Ago', tithes: 78, offerings: 45, campaigns: 40 },
  { label: 'Sep', tithes: 82, offerings: 48, campaigns: 42 },
  { label: 'Oct', tithes: 85, offerings: 50, campaigns: 45 },
  { label: 'Nov', tithes: 88, offerings: 54, campaigns: 52 },
  { label: 'Dic', tithes: 96, offerings: 60, campaigns: 58 },
];
