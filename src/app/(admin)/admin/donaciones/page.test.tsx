import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
}));
const useCases = vi.hoisted(() => ({
  listDonations: vi.fn(),
  getDonationReports: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('REDIRECT_LOGIN');
  }),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope:
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({ currency: 'COP' })),
}));
vi.mock('@/features/donations/application/list-donations', () => ({
  listDonations: useCases.listDonations,
}));
vi.mock('@/features/donations/application/get-donation-reports', () => ({
  getDonationReports: useCases.getDonationReports,
}));
vi.mock('@/features/donations/actions/donation-actions', () => ({
  confirmDonationAction: vi.fn(),
}));
vi.mock('@/features/donations/presentation/donation-report', () => ({
  DonationReport: () => <div>Reporte</div>,
}));

import AdminDonacionesPage from './page';

function params(status?: string): { searchParams: Promise<{ status?: string }> } {
  return { searchParams: Promise.resolve(status ? { status } : {}) };
}

describe('AdminDonacionesPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    useCases.listDonations.mockResolvedValue([]);
    useCases.getDonationReports.mockResolvedValue({
      report: { confirmedCount: 0, totalAmount: 0, bySede: [] },
      currency: 'COP',
      global: false,
    });
  });

  it('redirige a /login sin sesión', async () => {
    state.user = null;
    await expect(AdminDonacionesPage(params())).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('muestra donaciones y reporte del ámbito de sede', async () => {
    render(await AdminDonacionesPage(params('pending')));

    expect(useCases.listDonations).toHaveBeenCalledWith(sedeAdmin, 'sede-1', 'pending');
    expect(screen.getByRole('heading', { level: 1, name: 'Donaciones' })).toBeVisible();
    expect(screen.getByText(/Sin pasarelas ni cobro online/)).toBeVisible();
    expect(screen.getByText('Reporte')).toBeVisible();
  });

  it('el agregado global se niega a un usuario de sede', async () => {
    state.scope = null;
    useCases.listDonations.mockResolvedValue(null);
    useCases.getDonationReports.mockResolvedValue(null);

    render(await AdminDonacionesPage(params()));

    expect(screen.getByText(/agregado global.*solo para el superadministrador/)).toBeVisible();
    expect(screen.queryByText('Reporte')).toBeNull();
  });

  it('el superadmin ve el agregado global', async () => {
    state.user = superadmin;
    state.scope = null;

    render(await AdminDonacionesPage(params()));

    expect(useCases.listDonations).toHaveBeenCalledWith(superadmin, null, undefined);
    expect(screen.getByText('Reporte')).toBeVisible();
  });

  it('un VIEWER no confirma', async () => {
    state.user = viewer;

    render(await AdminDonacionesPage(params()));

    expect(screen.getByRole('heading', { level: 1, name: 'Donaciones' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Confirmar donación/ })).toBeNull();
  });
});
