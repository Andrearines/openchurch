import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent } from '@/features/events/__tests__/fixtures';
import { emptySiteImageGalleries } from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getUpcomingEventsForSedeSlug: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));
const church = vi.hoisted(() => ({ findChurch: vi.fn() }));

vi.mock('@/features/events/application/get-upcoming-events', () => ({
  getUpcomingEventsForSedeSlug: useCase.getUpcomingEventsForSedeSlug,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));
vi.mock('@/features/site/data/public-site-repository', () => ({
  PrismaPublicSiteRepository: class {
    findChurch = church.findChurch;
  },
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedeEventosPage from './page';

function context(sede: string, query: Record<string, string> = {}) {
  return {
    params: Promise.resolve({ sede }),
    searchParams: Promise.resolve(query),
  };
}

const sede = {
  id: 'sede-1',
  name: 'Templo',
  slug: 'templo',
  location: null,
  city: null,
  address: null,
  pastorName: 'Ana',
  pastorEmail: 'ana@gracia.org',
  logoKey: null,
  siteTitle: null,
  contactEmail: null,
  phone: null,
};

describe('WebSedeEventosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    church.findChurch.mockResolvedValue({ timezone: 'UTC' });
    galleries.getSiteImageGalleries.mockResolvedValue(emptySiteImageGalleries());
    useCase.getUpcomingEventsForSedeSlug.mockResolvedValue({
      sede,
      events: [makePublicEvent({ sedeIds: ['sede-1'] })],
      timezone: 'UTC',
    });
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra solo los eventos de la sede del slug con ventana mensual ampliada', async () => {
    render(await WebSedeEventosPage(context('templo', { month: '2026-12' })));

    expect(useCase.getUpcomingEventsForSedeSlug).toHaveBeenCalledWith(
      'templo',
      new Date('2026-11-29T00:00:00.000Z'),
      new Date('2027-01-12T00:00:00.000Z'),
    );
    expect(galleries.getSiteImageGalleries).toHaveBeenCalledWith('sede-1');
    expect(screen.getByRole('heading', { level: 1, name: 'Eventos de Templo' })).toBeVisible();
    const detailLinks = screen.getAllByRole('link', { name: /Evento uno/ });
    expect(detailLinks.length).toBeGreaterThan(0);
    for (const link of detailLinks) {
      expect(link).toHaveAttribute('href', '/web/templo/eventos/evento-uno');
    }
  });

  it('interpreta view y date conservando el baseHref de la sede y la zona horaria', async () => {
    church.findChurch.mockResolvedValue({ timezone: 'America/Bogota' });
    useCase.getUpcomingEventsForSedeSlug.mockResolvedValue({
      sede,
      events: [makePublicEvent({ sedeIds: ['sede-1'] })],
      timezone: 'America/Bogota',
    });

    render(
      await WebSedeEventosPage(
        context('templo', { view: 'tres-dias', date: '2026-12-20' }),
      ),
    );

    expect(useCase.getUpcomingEventsForSedeSlug).toHaveBeenCalledWith(
      'templo',
      new Date('2026-12-19T00:00:00.000Z'),
      new Date('2026-12-24T00:00:00.000Z'),
    );
    expect(screen.getByRole('link', { name: '3 días' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: '3 días anteriores' })).toHaveAttribute(
      'href',
      '/web/templo/eventos?view=tres-dias&date=2026-12-17',
    );
    expect(screen.getAllByRole('link', { name: /Evento uno/ })[0]).toHaveAttribute(
      'href',
      '/web/templo/eventos/evento-uno',
    );
  });

  it('da 404 si la sede no existe sin consultar galerías', async () => {
    useCase.getUpcomingEventsForSedeSlug.mockResolvedValue(null);

    await expect(WebSedeEventosPage(context('otra'))).rejects.toThrow('NOT_FOUND');
    expect(galleries.getSiteImageGalleries).not.toHaveBeenCalled();
  });
});
