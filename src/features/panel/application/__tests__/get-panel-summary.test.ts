import { describe, expect, it, vi } from 'vitest';
import { formatAmount } from '@/features/donations/domain/donation';
import type { PanelSummaryRepository } from '../../data/panel-summary-repository';
import type {
  PanelChurchIdentity,
  PanelDonationAmount,
  PanelScope,
} from '../../domain/panel-summary';
import {
  churchFixture,
  fixedNow,
  sedeFixture,
  sedeUserFixture,
  superadminFixture,
} from '../../__tests__/fixtures';
import { getPanelSummary, getPanelSummaryForSedeSlug } from '../get-panel-summary';

const confirmedDonationsFixture: PanelDonationAmount[] = [
  { amount: 30, confirmedAt: new Date('2026-12-05T15:00:00Z') },
  { amount: 20, confirmedAt: new Date('2026-11-10T15:00:00Z') },
];

function makeRepository() {
  return {
    findChurchSettings: vi.fn(async (): Promise<PanelChurchIdentity | null> => churchFixture),
    findSedeBySlug: vi.fn(async (slug: string) => (slug === sedeFixture.slug ? sedeFixture : null)),
    findSedeById: vi.fn(async (id: string) => (id === sedeFixture.id ? sedeFixture : null)),
    listSedes: vi.fn(async () => [sedeFixture]),
    countSedes: vi.fn(async () => 1),
    countUsers: vi.fn(async (_scope: PanelScope) => 3),
    countPosts: vi.fn(async (_scope: PanelScope) => 4),
    countSermons: vi.fn(async (_scope: PanelScope) => 5),
    countEvents: vi.fn(async (_scope: PanelScope) => 6),
    countProjects: vi.fn(async (_scope: PanelScope) => 7),
    listConfirmedDonations: vi.fn(
      async (_scope: PanelScope): Promise<PanelDonationAmount[]> => confirmedDonationsFixture,
    ),
    findAdmins: vi.fn(async (_scope: PanelScope) => [superadminFixture]),
  } satisfies PanelSummaryRepository;
}

describe('getPanelSummary', () => {
  it('compone el panel global con cifras reales de sedes, usuarios, publicaciones y prédicas', async () => {
    const repository = makeRepository();

    const summary = await getPanelSummary({ kind: 'global' }, repository, fixedNow);

    expect(summary).not.toBeNull();
    expect(summary!.church).toEqual(churchFixture);
    expect(summary!.sede).toBeNull();
    expect(summary!.scope).toEqual({ kind: 'global' });
    expect(repository.countSedes).toHaveBeenCalledTimes(1);
    expect(repository.listSedes).toHaveBeenCalledTimes(1);
    expect(summary!.sedes).toEqual([sedeFixture]);
    expect(repository.countUsers).toHaveBeenCalledWith({ kind: 'global' });
    expect(repository.countPosts).toHaveBeenCalledWith({ kind: 'global' });
    expect(repository.countSermons).toHaveBeenCalledWith({ kind: 'global' });
    expect(repository.listConfirmedDonations).toHaveBeenCalledWith({ kind: 'global' });
    expect(repository.findAdmins).toHaveBeenCalledWith({ kind: 'global' });
    expect(summary!.metrics).toEqual([
      {
        id: 'sedes',
        label: 'Sedes',
        value: '1',
        note: 'Datos reales de tu instalación',
        count: 1,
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
    expect(summary!.metrics.every((metric) => !('isDemo' in metric))).toBe(true);
    expect(summary!.metrics.every((metric) => metric.value !== '—')).toBe(true);
  });

  it('construye el gráfico real con donaciones confirmadas de los últimos 12 meses', async () => {
    const summary = await getPanelSummary({ kind: 'global' }, makeRepository(), fixedNow);

    expect(summary!.chartMonths).toHaveLength(12);
    expect(summary!.chartMonths[0].key).toBe('2026-01');
    expect(summary!.chartMonths[11].key).toBe('2026-12');
    expect(summary!.chartMonths.find((month) => month.key === '2026-12')).toMatchObject({
      label: 'Dic',
      total: 30,
      count: 1,
    });
    expect(summary!.chartMonths.find((month) => month.key === '2026-11')).toMatchObject({
      label: 'Nov',
      total: 20,
      count: 1,
    });
  });

  it('no consulta eventos ni proyectos en el ámbito global', async () => {
    const repository = makeRepository();

    await getPanelSummary({ kind: 'global' }, repository, fixedNow);

    expect(repository.countEvents).not.toHaveBeenCalled();
    expect(repository.countProjects).not.toHaveBeenCalled();
  });

  it('en sede consulta solo su ámbito y suma donaciones confirmadas con su total formateado', async () => {
    const repository = makeRepository();
    repository.findAdmins.mockResolvedValue([sedeUserFixture]);

    const summary = await getPanelSummary(
      { kind: 'sede', sedeId: sedeFixture.id },
      repository,
      fixedNow,
    );

    expect(repository.findSedeById).toHaveBeenCalledWith(sedeFixture.id);
    expect(repository.countUsers).toHaveBeenCalledWith({
      kind: 'sede',
      sedeId: sedeFixture.id,
    });
    expect(repository.countEvents).toHaveBeenCalledWith({
      kind: 'sede',
      sedeId: sedeFixture.id,
    });
    expect(repository.countProjects).toHaveBeenCalledWith({
      kind: 'sede',
      sedeId: sedeFixture.id,
    });
    expect(repository.listConfirmedDonations).toHaveBeenCalledWith({
      kind: 'sede',
      sedeId: sedeFixture.id,
    });
    expect(repository.countSedes).not.toHaveBeenCalled();
    expect(repository.listSedes).not.toHaveBeenCalled();
    expect(repository.countPosts).not.toHaveBeenCalled();
    expect(repository.countSermons).not.toHaveBeenCalled();
    expect(summary!.metrics).toEqual([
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
        note: `Total confirmado: ${formatAmount(50, 'USD')} · Solo confirmadas`,
        count: 2,
      },
    ]);
    expect(summary!.chartMonths.find((month) => month.key === '2026-12')).toMatchObject({
      total: 30,
      count: 1,
    });
  });

  it('refleja métricas en cero y gráfico vacío cuando el ámbito no tiene registros', async () => {
    const repository = makeRepository();
    repository.countSedes.mockResolvedValue(0);
    repository.countUsers.mockResolvedValue(0);
    repository.countPosts.mockResolvedValue(0);
    repository.countSermons.mockResolvedValue(0);
    repository.listConfirmedDonations.mockResolvedValue([]);

    const summary = await getPanelSummary({ kind: 'global' }, repository, fixedNow);

    expect(summary!.metrics.map((metric) => metric.count)).toEqual([0, 0, 0, 0]);
    expect(summary!.metrics.map((metric) => metric.value)).toEqual(['0', '0', '0', '0']);
    expect(summary!.chartMonths).toHaveLength(12);
    expect(
      summary!.chartMonths.every((month) => month.total === 0 && month.count === 0),
    ).toBe(true);
  });

  it('no cuenta ni lista usuarios de sede en el ámbito global', async () => {
    const repository = makeRepository();
    repository.findAdmins.mockResolvedValue([superadminFixture]);

    const summary = await getPanelSummary({ kind: 'global' }, repository, fixedNow);

    expect(repository.countUsers).toHaveBeenCalledWith({ kind: 'global' });
    expect(summary!.admins).toEqual([superadminFixture]);
    expect(summary!.admins.some((admin) => admin.id === 'user-sede')).toBe(false);
  });

  it('devuelve null si no hay configuración de la iglesia sin consultar conteos', async () => {
    const repository = makeRepository();
    repository.findChurchSettings.mockResolvedValue(null);

    await expect(getPanelSummary({ kind: 'global' }, repository, fixedNow)).resolves.toBeNull();
    expect(repository.countUsers).not.toHaveBeenCalled();
    expect(repository.countPosts).not.toHaveBeenCalled();
    expect(repository.countSermons).not.toHaveBeenCalled();
    expect(repository.listConfirmedDonations).not.toHaveBeenCalled();
  });

  it('devuelve null si el sedeId no existe sin consultar conteos', async () => {
    const repository = makeRepository();

    await expect(
      getPanelSummary({ kind: 'sede', sedeId: 'inexistente' }, repository, fixedNow),
    ).resolves.toBeNull();
    expect(repository.countUsers).not.toHaveBeenCalled();
    expect(repository.countEvents).not.toHaveBeenCalled();
    expect(repository.countProjects).not.toHaveBeenCalled();
    expect(repository.listConfirmedDonations).not.toHaveBeenCalled();
  });
});

describe('getPanelSummaryForSedeSlug', () => {
  it('acota el resumen a la sede indicada y muestra su pastor y ubicación', async () => {
    const repository = makeRepository();
    repository.findAdmins.mockResolvedValue([sedeUserFixture]);

    const summary = await getPanelSummaryForSedeSlug(sedeFixture.slug, repository);

    expect(repository.findSedeBySlug).toHaveBeenCalledWith(sedeFixture.slug);
    expect(repository.findSedeById).toHaveBeenCalledWith(sedeFixture.id);
    expect(repository.countUsers).toHaveBeenCalledWith({
      kind: 'sede',
      sedeId: sedeFixture.id,
    });
    expect(repository.countSedes).not.toHaveBeenCalled();
    expect(repository.listSedes).not.toHaveBeenCalled();
    expect(repository.countPosts).not.toHaveBeenCalled();
    expect(repository.countSermons).not.toHaveBeenCalled();
    expect(summary!.sedes).toEqual([]);
    expect(summary!.sede).toEqual(sedeFixture);
    expect(summary!.metrics[0]).toEqual({
      id: 'users',
      label: 'Usuarios de la sede',
      value: '3',
      note: 'Asignados a esta sede',
      count: 3,
    });
    expect(summary!.admins).toEqual([sedeUserFixture]);
    expect(summary!.settings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'pastor', value: sedeFixture.pastorName }),
        expect.objectContaining({ id: 'location', value: sedeFixture.location }),
        expect.objectContaining({ id: 'bank-account', state: 'upcoming' }),
      ]),
    );
  });

  it('devuelve null para un slug inexistente sin consultar usuarios', async () => {
    const repository = makeRepository();

    await expect(getPanelSummaryForSedeSlug('no-existe', repository)).resolves.toBeNull();
    expect(repository.findSedeById).not.toHaveBeenCalled();
    expect(repository.countUsers).not.toHaveBeenCalled();
  });

  it('no menciona pasarelas de pago en los ajustes', async () => {
    const summary = await getPanelSummaryForSedeSlug(sedeFixture.slug, makeRepository());

    expect(JSON.stringify(summary!.settings)).not.toMatch(/stripe|paypal/i);
  });
});
