import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedSermon } from '@/features/sermons/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getPublishedSermons: vi.fn() }));

vi.mock('@/features/sermons/application/get-published-sermons', () => ({
  getPublishedSermons: useCase.getPublishedSermons,
}));

import WebPredicasPage from './page';

describe('WebPredicasPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('muestra solo prédicas publicadas globales con enlaces al detalle', async () => {
    useCase.getPublishedSermons.mockResolvedValue([
      makePublishedSermon({ id: 's1', sedeId: null }),
      makePublishedSermon({ id: 's2', sedeId: null, slug: 'otra', title: 'Otra prédica' }),
    ]);

    render(await WebPredicasPage());

    expect(useCase.getPublishedSermons).toHaveBeenCalledWith(null);
    expect(screen.getByRole('heading', { level: 1, name: 'Prédicas' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Prédica publicada/ })).toHaveAttribute(
      'href',
      '/web/predicas/predica-publicada',
    );
  });

  it('muestra estado vacío sin inventar prédicas', async () => {
    useCase.getPublishedSermons.mockResolvedValue([]);

    render(await WebPredicasPage());

    expect(screen.getByText(/Todavía no hay prédicas publicadas/)).toBeVisible();
  });
});
