import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeAccount } from '@/features/donations/__tests__/fixtures';
import { makeSite, sedeFixture } from '@/features/site/__tests__/fixtures';
import type { PublicSedeSite } from '@/features/site/application/get-public-site';
import { emptySiteImageGalleries } from '@/features/site/domain/site-image';

const state = vi.hoisted(() => ({ site: null as PublicSedeSite | null, accounts: [] as ReturnType<typeof makeAccount>[] }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));
const useCase = vi.hoisted(() => ({
  getPublicSiteForSede: vi.fn(),
  getSiteImageGalleries: vi.fn(),
  getActiveAccounts: vi.fn(),
}));

vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSiteForSede: useCase.getPublicSiteForSede,
  getSiteImageGalleries: useCase.getSiteImageGalleries,
}));
vi.mock('@/features/donations/application/get-active-accounts', () => ({
  getActiveAccounts: useCase.getActiveAccounts,
}));
vi.mock('@/features/setup/data/site-read-repository', () => ({
  getChurchBrand: vi.fn(async () => ({ currency: 'COP' })),
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));
vi.mock('@/features/donations/presentation/donation-form', () => ({
  DonationForm: ({
    sedeSlug,
    accounts,
    currency,
  }: {
    sedeSlug: string;
    accounts: readonly { id: string }[];
    currency: string;
  }) => (
    <form aria-label="Ya aporté">
      <input type="hidden" name="sedeSlug" value={sedeSlug} />
      <p>{`Formulario ${sedeSlug} · ${accounts.length} · ${currency}`}</p>
      <button type="submit">Registrar mi ofrenda</button>
    </form>
  ),
}));

import WebSedeOfrendarPage from './page';

function params(slug: string): { params: Promise<{ sede: string }> } {
  return { params: Promise.resolve({ sede: slug }) };
}

describe('WebSedeOfrendarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const site = makeSite();
    state.site = {
      sede: site.sedes[0],
      churchName: site.name,
      siteName: site.sedes[0].name,
      contactEmail: site.contactEmail,
      phone: site.phone,
    };
    state.accounts = [];
    useCase.getPublicSiteForSede.mockImplementation(async () => state.site);
    useCase.getSiteImageGalleries.mockImplementation(async () => emptySiteImageGalleries());
    useCase.getActiveAccounts.mockImplementation(async () => state.accounts);
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra solo cuentas activas con número completo y moneda real', async () => {
    state.accounts = [
      makeAccount({ id: 'a1', isPrimary: true, accountNumber: '1234 5678 9012' }),
      makeAccount({ id: 'a2', accountNumber: '9876-5432', bankName: 'Otro Banco' }),
    ];

    const { container } = render(await WebSedeOfrendarPage(params(sedeFixture.slug)));

    expect(useCase.getActiveAccounts).toHaveBeenCalledWith(sedeFixture.id);
    expect(screen.getByRole('heading', { level: 1, name: /Ofrendas en Templo Principal/ })).toBeVisible();
    expect(screen.getByText('1234 5678 9012').className).toContain('tabular-nums');
    expect(screen.getByText('9876-5432')).toBeVisible();
    expect(screen.getByText('Principal')).toBeVisible();
    expect(screen.getAllByText(/Moneda: COP/).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/stripe|paypal/i);
    expect(container.textContent).not.toMatch(/pago online|botón pagar/i);
    expect(screen.getByRole('form', { name: 'Ya aporté' })).toBeVisible();
    expect(screen.getByText(`Formulario ${sedeFixture.slug} · 2 · COP`)).toBeVisible();
    expect(screen.getByText(/sin cobro con tarjeta ni pasarelas/)).toBeVisible();
    expect(screen.queryByText(/será confirmada por un administrador de la sede/)).toBeNull();
  });

  it('muestra el marco de ofrendas del ámbito de la sede junto al formulario', async () => {
    state.accounts = [makeAccount({ id: 'a1', accountNumber: '1234' })];

    render(await WebSedeOfrendarPage(params(sedeFixture.slug)));

    expect(useCase.getSiteImageGalleries).toHaveBeenCalledTimes(1);
    expect(useCase.getSiteImageGalleries).toHaveBeenCalledWith(sedeFixture.id);
    expect(screen.getByText('Sin imagen todavía')).toBeVisible();
    expect(screen.getByRole('form', { name: 'Ya aporté' })).toBeVisible();
  });

  it('estado vacío cuando la sede no tiene cuentas', async () => {
    render(await WebSedeOfrendarPage(params(sedeFixture.slug)));
    expect(screen.getByText(/todavía no ha publicado cuentas bancarias/)).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('da 404 para una sede inexistente sin consultar galerías ni cuentas', async () => {
    state.site = null;

    await expect(WebSedeOfrendarPage(params('no-existe'))).rejects.toThrow('NOT_FOUND');
    expect(useCase.getSiteImageGalleries).not.toHaveBeenCalled();
    expect(useCase.getActiveAccounts).not.toHaveBeenCalled();
  });
});
