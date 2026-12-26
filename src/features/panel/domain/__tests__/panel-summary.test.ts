import { describe, expect, it } from 'vitest';
import { formatAmount } from '@/features/donations/domain/donation';
import {
  buildDonationChart,
  buildPanelMetrics,
  summarizeConfirmedDonations,
  type PanelCounts,
} from '../panel-summary';

const countsFixture: PanelCounts = {
  sedes: 2,
  users: 3,
  posts: 4,
  sermons: 5,
  events: 6,
  projects: 7,
  confirmedDonations: { count: 2, totalAmount: 125.5 },
};

describe('buildPanelMetrics', () => {
  it('compone las métricas globales reales en orden con sus notas y conteos', () => {
    const metrics = buildPanelMetrics({ kind: 'global' }, countsFixture, 'USD');

    expect(metrics).toEqual([
      {
        id: 'sedes',
        label: 'Sedes',
        value: '2',
        note: 'Datos reales de tu instalación',
        count: 2,
      },
      {
        id: 'users',
        label: 'Usuarios',
        value: '3',
        note: 'Solo usuarios globales',
        count: 3,
      },
      {
        id: 'posts',
        label: 'Publicaciones',
        value: '4',
        note: 'Solo publicaciones globales · incluye borradores',
        count: 4,
      },
      {
        id: 'sermons',
        label: 'Prédicas',
        value: '5',
        note: 'Solo prédicas globales · incluye borradores',
        count: 5,
      },
    ]);
    expect(metrics.every((metric) => !('isDemo' in metric))).toBe(true);
  });

  it('compone las métricas de sede en orden y formatea el total confirmado', () => {
    const metrics = buildPanelMetrics({ kind: 'sede', sedeId: 'sede-1' }, countsFixture, 'USD');

    expect(metrics).toEqual([
      {
        id: 'users',
        label: 'Usuarios de la sede',
        value: '3',
        note: 'Asignados a esta sede',
        count: 3,
      },
      {
        id: 'events',
        label: 'Eventos',
        value: '6',
        note: 'Compartidos con esta sede · incluye cancelados',
        count: 6,
      },
      {
        id: 'projects',
        label: 'Proyectos',
        value: '7',
        note: 'Proyectos de esta sede',
        count: 7,
      },
      {
        id: 'donations',
        label: 'Donaciones',
        value: '2',
        note: `Total confirmado: ${formatAmount(125.5, 'USD')} · Solo confirmadas`,
        count: 2,
      },
    ]);
    expect(metrics.every((metric) => !('isDemo' in metric))).toBe(true);
  });

  it('presenta el total de donaciones en la moneda de la iglesia', () => {
    const [donations] = buildPanelMetrics(
      { kind: 'sede', sedeId: 'sede-1' },
      { ...countsFixture, confirmedDonations: { count: 1, totalAmount: 40 } },
      'COP',
    ).slice(3);

    expect(donations.note).toContain(formatAmount(40, 'COP'));
  });
});

describe('summarizeConfirmedDonations', () => {
  it('suma importes y cuenta las donaciones recibidas', () => {
    expect(
      summarizeConfirmedDonations([
        { amount: 10.5, confirmedAt: new Date('2026-12-01T15:00:00Z') },
        { amount: 20, confirmedAt: null },
        { amount: 5.25, confirmedAt: new Date('2026-10-01T15:00:00Z') },
      ]),
    ).toEqual({ count: 3, totalAmount: 35.75 });
  });

  it('devuelve ceros cuando no hay donaciones', () => {
    expect(summarizeConfirmedDonations([])).toEqual({ count: 0, totalAmount: 0 });
  });
});

describe('buildDonationChart', () => {
  const timezone = 'America/Bogota';
  const now = new Date('2026-12-15T12:00:00Z');

  it('construye 12 meses consecutivos que terminan en el mes actual', () => {
    const chart = buildDonationChart([], timezone, now);

    expect(chart).toHaveLength(12);
    expect(chart.map((month) => month.key)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(chart.map((month) => month.label)).toEqual([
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
    ]);
    expect(chart.every((month) => month.total === 0 && month.count === 0)).toBe(true);
  });

  it('agrupa importes y conteos por mes de confirmedAt en la zona horaria de la iglesia', () => {
    const chart = buildDonationChart(
      [
        { amount: 10, confirmedAt: new Date('2026-12-05T15:00:00Z') },
        { amount: 15, confirmedAt: new Date('2026-12-20T15:00:00Z') },
        { amount: 30, confirmedAt: new Date('2026-12-01T02:00:00Z') },
      ],
      timezone,
      now,
    );

    const november = chart.find((month) => month.key === '2026-11');
    const december = chart.find((month) => month.key === '2026-12');
    expect(november).toMatchObject({ total: 30, count: 1 });
    expect(december).toMatchObject({ total: 25, count: 2 });
  });

  it('ignora donaciones sin confirmedAt y fuera de la ventana de 12 meses', () => {
    const chart = buildDonationChart(
      [
        { amount: 99, confirmedAt: null },
        { amount: 50, confirmedAt: new Date('2025-12-15T15:00:00Z') },
        { amount: 20, confirmedAt: new Date('2026-01-10T15:00:00Z') },
        { amount: 40, confirmedAt: new Date('2027-01-05T15:00:00Z') },
      ],
      timezone,
      now,
    );

    const total = chart.reduce((sum, month) => sum + month.total, 0);
    const count = chart.reduce((sum, month) => sum + month.count, 0);
    expect(total).toBe(20);
    expect(count).toBe(1);
    expect(chart[0]).toMatchObject({ key: '2026-01', total: 20, count: 1 });
  });

  it('calcula la ventana según la zona horaria cuando now está cerca de fin de mes', () => {
    const chart = buildDonationChart([], 'Pacific/Kiritimati', new Date('2026-12-31T12:00:00Z'));

    expect(chart[0].key).toBe('2026-02');
    expect(chart[11].key).toBe('2027-01');
  });
});
