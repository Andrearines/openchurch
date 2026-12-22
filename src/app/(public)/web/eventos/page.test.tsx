import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent } from '@/features/events/__tests__/fixtures';
import {
  emptySiteImageGalleries,
  type PublicSiteImage,
  type SiteImageGalleries,
} from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getUpcomingEvents: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));

vi.mock('@/features/events/application/get-upcoming-events', () => ({
  getUpcomingEvents: useCase.getUpcomingEvents,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));

import WebEventosPage from './page';

function params(month?: string): { searchParams: Promise<{ month?: string }> } {
  return { searchParams: Promise.resolve(month ? { month } : {}) };
}

describe('WebEventosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
    useCase.getUpcomingEvents.mockResolvedValue({
      events: [makePublicEvent()],
      timezone: 'UTC',
      churchName: 'Iglesia Gracia',
    });
  });

  it('consulta el ámbito global con todos los programados del mes', async () => {
    render(await WebEventosPage(params('2026-12')));

    expect(useCase.getUpcomingEvents).toHaveBeenCalledWith(
      null,
      new Date('2026-12-01T00:00:00.000Z'),
      new Date('2027-01-01T00:00:00.000Z'),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Eventos' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Evento uno/ })).toHaveAttribute(
      'href',
      '/web/eventos/evento-uno',
    );
  });

  it('muestra estado vacío', async () => {
    useCase.getUpcomingEvents.mockResolvedValue({ events: [], timezone: 'UTC' });

    render(await WebEventosPage(params('2026-12')));

    expect(screen.getByText(/No hay eventos programados en este mes/)).toBeVisible();
  });

  it('muestra el carrusel de la galería de eventos con las imágenes ordenadas', async () => {
    const galleriesValue: SiteImageGalleries = {
      ...emptySiteImageGalleries(),
      events: [
        {
          id: 'e1',
          slot: 'events',
          objectKey: 'site/e1.png',
          mime: 'image/png',
          alt: 'Primer evento',
          position: 0,
          url: '/api/assets/site/e1.png',
        },
        {
          id: 'e2',
          slot: 'events',
          objectKey: 'site/e2.png',
          mime: 'image/png',
          alt: 'Segundo evento',
          position: 1,
          url: '/api/assets/site/e2.png',
        },
      ],
    };
    galleries.getSiteImageGalleries.mockResolvedValue(galleriesValue);

    render(await WebEventosPage(params('2026-12')));

    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(screen.getByAltText('Primer evento')).toHaveAttribute('src', '/api/assets/site/e1.png');
    expect(screen.getByText('1 de 2')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(await screen.findByAltText('Segundo evento')).toHaveAttribute(
      'src',
      '/api/assets/site/e2.png',
    );
    expect(screen.getByText('2 de 2')).toBeVisible();
  });
});
