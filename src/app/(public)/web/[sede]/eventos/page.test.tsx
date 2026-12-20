import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent } from '@/features/events/__tests__/fixtures';
import { emptySiteImageGalleries } from '@/features/site/domain/site-image';

const useCase = vi.hoisted(() => ({ getUpcomingEventsForSedeSlug: vi.fn() }));
const galleries = vi.hoisted(() => ({ getSiteImageGalleries: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/events/application/get-upcoming-events', () => ({
  getUpcomingEventsForSedeSlug: useCase.getUpcomingEventsForSedeSlug,
}));
vi.mock('@/features/site/application/get-public-site', () => ({
  getSiteImageGalleries: galleries.getSiteImageGalleries,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedeEventosPage from './page';

function context(sede: string, month?: string) {
  return {
    params: Promise.resolve({ sede }),
    searchParams: Promise.resolve(month ? { month } : {}),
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
};

describe('WebSedeEventosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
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

  it('muestra solo los eventos de la sede del slug', async () => {
    render(await WebSedeEventosPage(context('templo', '2026-12')));

    expect(useCase.getUpcomingEventsForSedeSlug).toHaveBeenCalledWith(
      'templo',
      new Date('2026-12-01T00:00:00.000Z'),
      new Date('2027-01-01T00:00:00.000Z'),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Eventos de Templo' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Evento uno/ })).toHaveAttribute(
      'href',
      '/web/templo/eventos/evento-uno',
    );
  });

  it('da 404 si la sede no existe', async () => {
    useCase.getUpcomingEventsForSedeSlug.mockResolvedValue(null);

    await expect(WebSedeEventosPage(context('otra'))).rejects.toThrow('NOT_FOUND');
  });
});
