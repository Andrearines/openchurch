import { describe, expect, it, vi } from 'vitest';
import { DEMO_DATA_LABEL, DEMO_METRIC_VALUE, DEMO_MONTHS } from '@/data/demo/panel';
import type { PanelSummaryRepository } from '../../data/panel-summary-repository';
import type { PanelChurchIdentity, PanelScope } from '../../domain/panel-summary';
import {
  churchFixture,
  sedeFixture,
  sedeUserFixture,
  superadminFixture,
} from '../../__tests__/fixtures';
import { getPanelSummary, getPanelSummaryForSedeSlug } from '../get-panel-summary';

function makeRepository() {
  return {
    findChurchSettings: vi.fn(async (): Promise<PanelChurchIdentity | null> => churchFixture),
    findSedeBySlug: vi.fn(async (slug: string) => (slug === sedeFixture.slug ? sedeFixture : null)),
    findSedeById: vi.fn(async (id: string) => (id === sedeFixture.id ? sedeFixture : null)),
    listSedes: vi.fn(async () => [sedeFixture]),
    countSedes: vi.fn(async () => 1),
    countUsers: vi.fn(async (_scope: PanelScope) => 1),
    findAdmins: vi.fn(async (_scope: PanelScope) => [superadminFixture]),
  } satisfies PanelSummaryRepository;
}

describe('getPanelSummary', () => {
  it('compone el panel global con identidad y conteos reales de la instalación', async () => {
    const repository = makeRepository();

    const summary = await getPanelSummary({ kind: 'global' }, repository);

    expect(summary).not.toBeNull();
    expect(summary!.church).toEqual(churchFixture);
    expect(summary!.sede).toBeNull();
    expect(summary!.scope).toEqual({ kind: 'global' });
    expect(repository.countSedes).toHaveBeenCalledTimes(1);
    expect(repository.listSedes).toHaveBeenCalledTimes(1);
    expect(summary!.sedes).toEqual([sedeFixture]);
    expect(repository.countUsers).toHaveBeenCalledWith({ kind: 'global' });
    expect(repository.findAdmins).toHaveBeenCalledWith({ kind: 'global' });
    expect(summary!.metrics.slice(0, 2)).toEqual([
      expect.objectContaining({
        id: 'sedes',
        label: 'Sedes',
        value: '1',
        isDemo: false,
      }),
      expect.objectContaining({
        id: 'users',
        label: 'Usuarios',
        value: '1',
        note: 'Solo usuarios globales',
        isDemo: false,
      }),
    ]);
    expect(summary!.chartMonths).toBe(DEMO_MONTHS);
  });

  it('marca como ejemplo los módulos sin tabla y nunca inventa cifras', async () => {
    const summary = await getPanelSummary({ kind: 'global' }, makeRepository());

    const demoMetrics = summary!.metrics.filter((metric) => metric.isDemo);
    expect(demoMetrics).toHaveLength(2);
    expect(demoMetrics.map((metric) => metric.label)).toEqual(['Publicaciones', 'Prédicas']);
    expect(demoMetrics.every((metric) => metric.value === DEMO_METRIC_VALUE)).toBe(true);
    expect(demoMetrics.every((metric) => metric.note === `Cifra ilustrativa · ${DEMO_DATA_LABEL}`)).toBe(
      true,
    );
  });

  it('no cuenta ni lista usuarios de sede en el ámbito global', async () => {
    const repository = makeRepository();
    repository.findAdmins.mockResolvedValue([superadminFixture]);

    const summary = await getPanelSummary({ kind: 'global' }, repository);

    expect(repository.countUsers).toHaveBeenCalledWith({ kind: 'global' });
    expect(summary!.admins).toEqual([superadminFixture]);
    expect(summary!.admins.some((admin) => admin.id === 'user-sede')).toBe(false);
  });

  it('devuelve null si no hay configuración de la iglesia', async () => {
    const repository = makeRepository();
    repository.findChurchSettings.mockResolvedValue(null);

    await expect(getPanelSummary({ kind: 'global' }, repository)).resolves.toBeNull();
    expect(repository.countUsers).not.toHaveBeenCalled();
  });

  it('devuelve null si el sedeId no existe', async () => {
    const repository = makeRepository();

    await expect(
      getPanelSummary({ kind: 'sede', sedeId: 'inexistente' }, repository),
    ).resolves.toBeNull();
    expect(repository.countUsers).not.toHaveBeenCalled();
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
    expect(summary!.sedes).toEqual([]);
    expect(summary!.sede).toEqual(sedeFixture);
    expect(summary!.metrics[0]).toEqual(
      expect.objectContaining({ label: 'Usuarios de la sede', isDemo: false }),
    );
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
