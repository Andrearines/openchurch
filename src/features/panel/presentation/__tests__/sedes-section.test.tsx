import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getPanelSummary } from '../../application/get-panel-summary';
import type { PanelSummaryRepository } from '../../data/panel-summary-repository';
import type { PanelSedeIdentity } from '../../domain/panel-summary';
import {
  churchFixture,
  fixedNow,
  sedeFixture,
  superadminFixture,
} from '../../__tests__/fixtures';
import { PanelDashboard } from '../panel-dashboard';

const otraSede: PanelSedeIdentity = {
  id: 'sede-secundaria',
  name: 'Capilla El Olivar',
  slug: 'capilla-el-olivar',
  location: 'Medellín',
  city: 'Medellín',
  address: null,
  pastorName: 'David Ruiz',
  pastorEmail: 'david@gracia.org',
};

describe('sección Sedes del panel global', () => {
  it('muestra el conteo real de Prisma y enlaces a cada sede', async () => {
    const repository = {
      findChurchSettings: vi.fn(async () => churchFixture),
      findSedeBySlug: vi.fn(async () => sedeFixture),
      findSedeById: vi.fn(async () => sedeFixture),
      listSedes: vi.fn(async () => [sedeFixture, otraSede]),
      countSedes: vi.fn(async () => 2),
      countUsers: vi.fn(async () => 1),
      countPosts: vi.fn(async () => 1),
      countSermons: vi.fn(async () => 1),
      countEvents: vi.fn(async () => 0),
      countProjects: vi.fn(async () => 0),
      listConfirmedDonations: vi.fn(async () => []),
      findAdmins: vi.fn(async () => [superadminFixture]),
    } satisfies PanelSummaryRepository;

    const summary = await getPanelSummary({ kind: 'global' }, repository, fixedNow);
    expect(summary).not.toBeNull();
    render(<PanelDashboard summary={summary!} />);

    expect(repository.listSedes).toHaveBeenCalledTimes(1);
    expect(repository.countSedes).toHaveBeenCalledTimes(1);

    const sedesTile = screen.getAllByText('Sedes')[0].closest('div[class*="rounded-md"]');
    expect(sedesTile).not.toBeNull();
    expect(within(sedesTile as HTMLElement).getByText('2')).toBeVisible();
    expect(screen.getAllByText('Sedes').some((node) => node.tagName === 'H2')).toBe(true);

    expect(screen.getByRole('link', { name: /Templo Principal/ })).toHaveAttribute(
      'href',
      '/admin/sedes/templo-principal',
    );
    expect(screen.getByRole('link', { name: /Capilla El Olivar/ })).toHaveAttribute(
      'href',
      '/admin/sedes/capilla-el-olivar',
    );
    expect(screen.getByRole('link', { name: 'Ver todas las sedes' })).toHaveAttribute(
      'href',
      '/admin/sedes',
    );
  });
});
