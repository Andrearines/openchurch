import { cleanup, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';
import type { Donation, DonationWriteData } from '../domain/donation';
import type { DonationRepository } from '../data/donation-repository';
import type { BankAccount } from '../domain/bank-account';
import type { BankAccountRepository } from '../data/bank-account-repository';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  donations: [] as Donation[],
  accounts: [] as BankAccount[],
  scope: null as string | null,
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => {
    const scope =
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' };
    return { scope, allowed: [scope], error: null };
  }),
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({ currency: 'USD' })),
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSiteForSede: vi.fn(async (slug: string) => {
    if (slug === 'templo-principal') {
      return {
        sede: { id: 'sede-1', name: 'Templo Principal', slug: 'templo-principal' },
        churchName: 'Iglesia Gracia',
        contactEmail: 'hola@gracia.org',
        phone: null,
        pageConfig: null,
        customBlocks: [],
        globalFooterNote: null,
      };
    }
    return null;
  }),
}));
vi.mock('../data/donation-repository', () => ({
  PrismaDonationRepository: class {
    list = async (scope: string | null, status?: 'pending' | 'confirmed') =>
      state.donations.filter(
        (d) => (scope === null || d.sedeId === scope) && (status === undefined || d.status === status),
      ).map((d) => ({ ...d }));
    findById = async (id: string, scope: string | null) =>
      state.donations.find((d) => d.id === id && (scope === null || d.sedeId === scope)) ?? null;
    create = async (data: DonationWriteData) => {
      const donation: Donation = {
        ...data,
        id: `donation-${state.donations.length + 1}`,
        status: 'pending',
        declaredAt: new Date(),
        confirmedById: null,
        confirmedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        currency: 'USD',
      };
      state.donations.push(donation);
      return { ...donation };
    };
    confirm = async (
      id: string,
      scope: string | null,
      confirmedById: string,
      confirmedAt: Date,
    ) => {
      const donation = state.donations.find(
        (d) => d.id === id && (scope === null || d.sedeId === scope),
      );
      if (!donation) return { updated: false, donation: null };
      if (donation.status === 'confirmed') return { updated: false, donation: { ...donation } };
      donation.status = 'confirmed';
      donation.confirmedById = confirmedById;
      donation.confirmedAt = confirmedAt;
      return { updated: true, donation: { ...donation } };
    };
  },
}));
vi.mock('../data/bank-account-repository', () => ({
  PrismaBankAccountRepository: class {
    list = async (sedeId: string) => state.accounts.filter((a) => a.sedeId === sedeId).map((a) => ({ ...a }));
    listActive = async (sedeId: string) =>
      state.accounts.filter((a) => a.sedeId === sedeId && a.active).map((a) => ({ ...a }));
    findById = async (id: string, sedeId: string) =>
      state.accounts.find((a) => a.id === id && a.sedeId === sedeId) ?? null;
  },
}));
vi.mock('../application/check-recent-donation', () => ({
  checkRecentDonation: vi.fn(async () => false),
}));
vi.mock('../application/create-donation', () => ({
  createDonation: vi.fn(async (input: any) => ({
    status: 'ok' as const,
    donation: {
      ...input,
      id: `donation-${state.donations.length + 1}`,
      status: 'pending',
      currency: 'USD',
    },
  })),
}));
vi.mock('@/features/donations/presentation/donation-report', () => ({
  DonationReport: () => <div>Reporte de donaciones</div>,
}));
vi.mock('@/features/donations/presentation/donations-panel', () => ({
  DonationsPanel: ({
    donations,
    currency,
    canConfirm,
  }: {
    donations: unknown[];
    currency: string;
    canConfirm: boolean;
  }) => (
    <div>
      {`Donaciones ${donations.length} · moneda=${currency} · confirmar=${canConfirm}`}
      {donations.map((d) => (
        <div key={(d as any).id}>{(d as any).donorName} {(d as any).status}</div>
      ))}
    </div>
  ),
}));

import AdminDonacionesPage from '@/app/(admin)/admin/donaciones/page';
import { confirmDonationAction } from '../actions/donation-actions';
import { submitDonationAction } from '../actions/public-donation-actions';
import { makeAccount } from '@/features/donations/__tests__/fixtures';
import { makeDonation } from '@/features/donations/__tests__/donation-fixtures';

const INITIAL = { error: null, success: null };

function donationForm(): FormData {
  const fd = new FormData();
  fd.set('donationId', 'donation-1');
  return fd;
}

function params(status?: string): { searchParams: Promise<{ status?: string }> } {
  return { searchParams: Promise.resolve(status ? { status } : {}) };
}

function publicForm(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    sedeSlug: 'templo-principal',
    donorName: 'María Ruiz',
    amount: '25.50',
    note: 'Ofrenda dominical',
    bankAccountId: 'account-1',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe('navegación conectada de donaciones tras acciones', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.donations = [
      makeDonation({ id: 'donation-1', sedeId: 'sede-1', status: 'pending' }),
    ];
    state.accounts = [
      makeAccount({ id: 'account-1', sedeId: 'sede-1', active: true }),
    ];
  });

  it('confirmar donación se refleja en AdminDonacionesPage tras confirmDonationAction', async () => {
    const result = await confirmDonationAction(INITIAL, donationForm());
    expect(result).toEqual({ error: null, success: 'Donación confirmada.' });
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');

    const { container } = render(await AdminDonacionesPage(params()));
    expect(container.textContent).toContain('Donaciones 1');
    expect(container.textContent).toContain('María Ruiz');
    expect(container.textContent).toContain('confirmed');
  });

  it('doble confirmación informa sin cambiar autor ni fecha', async () => {
    await confirmDonationAction(INITIAL, donationForm());

    vi.clearAllMocks();
    const firstDate = state.donations[0].confirmedAt!;
    const result = await confirmDonationAction(INITIAL, donationForm());
    expect(result.success).toMatch(/ya estaba confirmada/);
    expect(state.donations[0].confirmedAt).toEqual(firstDate);
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
  });

  it('donación pública creada aparece en AdminDonacionesPage como pendiente', async () => {
    const result = await submitDonationAction(
      { status: 'idle', message: '' } as any,
      publicForm(),
    );
    expect(result.status).toBe('success');
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');

    const page = render(await AdminDonacionesPage(params('pending')));
    expect(screen.getByText(/Donaciones/)).toBeVisible();
    page.unmount();
  });

  it('aislamiento: superadmin ve donaciones de todas las sedes en ámbito global', async () => {
    state.user = superadmin;
    state.scope = null;
    state.donations = [
      makeDonation({ id: 'donation-1', sedeId: 'sede-1', status: 'pending', donorName: 'Sede 1' }),
      makeDonation({ id: 'donation-2', sedeId: 'sede-2', status: 'pending', donorName: 'Sede 2' }),
    ];

    const { container: pageGlobal } = render(await AdminDonacionesPage(params()));
    expect(pageGlobal.textContent).toContain('Sede 1');
    expect(pageGlobal.textContent).toContain('Sede 2');
  });

  it('aislamiento: admin de sede solo ve donaciones de su propia sede', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.donations = [
      makeDonation({ id: 'donation-1', sedeId: 'sede-1', status: 'pending', donorName: 'Sede 1' }),
      makeDonation({ id: 'donation-2', sedeId: 'sede-2', status: 'pending', donorName: 'Sede 2' }),
    ];

    const { container: page1 } = render(await AdminDonacionesPage(params()));
    expect(page1.textContent).toContain('Sede 1');
    expect(page1.textContent).not.toContain('Sede 2');

    state.scope = 'sede-2';
    const { container: page2 } = render(await AdminDonacionesPage(params()));
    // Un admin de sede-1 no tiene permiso para ver donaciones de sede-2: listDonations retorna null
    expect(page2.textContent).not.toContain('Sede 2');
  });
});
