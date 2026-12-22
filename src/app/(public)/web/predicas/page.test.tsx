import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublishedSermon } from '@/features/sermons/__tests__/fixtures';
import {
  emptySiteImageGalleries,
  type PublicSiteImage,
  type SiteImageGalleries,
} from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getPublishedSermons: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));

vi.mock('@/features/sermons/application/get-published-sermons', () => ({
  getPublishedSermons: useCase.getPublishedSermons,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));

import WebPredicasPage from './page';

describe('WebPredicasPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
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

  it('muestra el carrusel de la galería de prédicas con las imágenes ordenadas', async () => {
    useCase.getPublishedSermons.mockResolvedValue([]);
    const galleriesValue: SiteImageGalleries = {
      ...emptySiteImageGalleries(),
      sermons: [
        {
          id: 's1',
          slot: 'sermons',
          objectKey: 'site/s1.png',
          mime: 'image/png',
          alt: 'Primera prédica',
          position: 0,
          url: '/api/assets/site/s1.png',
        },
        {
          id: 's2',
          slot: 'sermons',
          objectKey: 'site/s2.png',
          mime: 'image/png',
          alt: 'Segunda prédica',
          position: 1,
          url: '/api/assets/site/s2.png',
        },
      ],
    };
    galleries.getSiteImageGalleries.mockResolvedValue(galleriesValue);

    render(await WebPredicasPage());

    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(screen.getByAltText('Primera prédica')).toHaveAttribute('src', '/api/assets/site/s1.png');
    expect(screen.getByText('1 de 2')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(await screen.findByAltText('Segunda prédica')).toHaveAttribute(
      'src',
      '/api/assets/site/s2.png',
    );
    expect(screen.getByText('2 de 2')).toBeVisible();
  });
});
