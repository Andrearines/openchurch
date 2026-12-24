import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent } from '@/features/events/__tests__/fixtures';
import {
  emptySiteImageGalleries,
  type SiteImageGalleries,
} from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getUpcomingEvents: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));
const church = vi.hoisted(() => ({ findChurch: vi.fn() }));

vi.mock('@/features/events/application/get-upcoming-events', () => ({
  getUpcomingEvents: useCase.getUpcomingEvents,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));
vi.mock('@/features/site/data/public-site-repository', () => ({
  PrismaPublicSiteRepository: class {
    findChurch = church.findChurch;
  },
}));

import WebEventosPage from './page';

function params(query: Record<string, string> = {}) {
  return { searchParams: Promise.resolve(query) };
}

describe('WebEventosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    church.findChurch.mockResolvedValue({ timezone: 'UTC' });
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
    useCase.getUpcomingEvents.mockResolvedValue({
      events: [makePublicEvent()],
      timezone: 'UTC',
      churchName: 'Iglesia Gracia',
    });
  });

  it('consulta el ámbito global con todos los programados del mes y ventana ampliada', async () => {
    render(await WebEventosPage(params({ month: '2026-12' })));

    expect(church.findChurch).toHaveBeenCalledTimes(1);
    expect(useCase.getUpcomingEvents).toHaveBeenCalledWith(
      null,
      new Date('2026-11-29T00:00:00.000Z'),
      new Date('2027-01-12T00:00:00.000Z'),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Eventos' })).toBeVisible();
    const detailLinks = screen.getAllByRole('link', { name: /Evento uno/ });
    expect(detailLinks.length).toBeGreaterThan(0);
    for (const link of detailLinks) {
      expect(link).toHaveAttribute('href', '/web/eventos/evento-uno');
    }
    expect(screen.getByRole('link', { name: 'Mes' })).toHaveAttribute('aria-current', 'page');
  });

  it('respeta view y date y conserva baseHref en los enlaces del calendario', async () => {
    render(
      await WebEventosPage(params({ view: 'semana', date: '2026-12-20' })),
    );

    expect(useCase.getUpcomingEvents).toHaveBeenCalledWith(
      null,
      new Date('2026-12-13T00:00:00.000Z'),
      new Date('2026-12-22T00:00:00.000Z'),
    );
    expect(screen.getByRole('link', { name: 'Semana' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Semana anterior' })).toHaveAttribute(
      'href',
      '/web/eventos?view=semana&date=2026-12-13',
    );
    expect(
      screen.getByRole('heading', { level: 2, name: '14 – 20 de diciembre de 2026' }),
    ).toBeVisible();
  });

  it('agrupa por la zona horaria de la iglesia', async () => {
    church.findChurch.mockResolvedValue({ timezone: 'America/Bogota' });
    useCase.getUpcomingEvents.mockResolvedValue({
      events: [
        makePublicEvent({
          startsAt: new Date('2026-12-21T02:30:00.000Z'),
          endsAt: new Date('2026-12-21T04:00:00.000Z'),
        }),
      ],
      timezone: 'America/Bogota',
      churchName: 'Iglesia Gracia',
    });

    render(await WebEventosPage(params({ month: '2026-12' })));

    expect(
      screen.getByRole('button', {
        name: /^domingo 20 de diciembre de 2026( \(hoy\))?: 1 evento$/,
      }),
    ).toBeVisible();
  });

  it('muestra estado vacío', async () => {
    useCase.getUpcomingEvents.mockResolvedValue({ events: [], timezone: 'UTC' });

    render(await WebEventosPage(params({ month: '2026-12' })));

    expect(screen.getByText(/No hay eventos programados en este periodo/)).toBeVisible();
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

    render(await WebEventosPage(params({ month: '2026-12' })));

    const carousel = screen.getByRole('region', { name: 'Imágenes de eventos' });
    expect(within(carousel).queryAllByRole('img')).toHaveLength(1);
    expect(within(carousel).getByAltText('Primer evento')).toHaveAttribute(
      'src',
      '/api/assets/site/e1.png',
    );
    expect(screen.getByText('1 de 2')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(within(carousel).queryAllByRole('img')).toHaveLength(1);
    expect(await within(carousel).findByAltText('Segundo evento')).toHaveAttribute(
      'src',
      '/api/assets/site/e2.png',
    );
    expect(screen.getByText('2 de 2')).toBeVisible();
  });
});
