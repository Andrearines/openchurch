import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSite } from '@/features/site/__tests__/fixtures';
import type { PublicSite } from '@/features/site/domain/public-site';

const state = vi.hoisted(() => ({ site: null as PublicSite | null }));
const navigation = vi.hoisted(() => ({ redirect: vi.fn() }));
const useCase = vi.hoisted(() => ({ getPublicSite: vi.fn() }));

vi.mock('@/features/site/application/get-public-site', () => ({
  getPublicSite: useCase.getPublicSite,
}));
vi.mock('next/navigation', () => ({ redirect: navigation.redirect }));

import WebOfrendarPage from './page';

describe('WebOfrendarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.site = makeSite();
    useCase.getPublicSite.mockImplementation(async () => state.site);
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_SETUP');
    });
  });

  it('muestra el selector de sedes sin formulario ni pasarela', async () => {
    const { container } = render(await WebOfrendarPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Ofrendas por sede' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Templo Principal' })).toHaveAttribute(
      'href',
      '/web/templo-principal/ofrendar',
    );
    expect(screen.getByText(/Las ofrendas se organizan por sede/)).toBeVisible();
    expect(container.textContent).not.toMatch(/stripe|paypal/i);
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByText(/cuenta bancaria global.*\d/)).toBeNull();
  });

  it('tiene estado vacío cuando no hay sedes', async () => {
    state.site = makeSite({ sedes: [] });

    render(await WebOfrendarPage());

    expect(screen.getByText(/Todavía no hay sedes publicadas/)).toBeVisible();
  });
});
