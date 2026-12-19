import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent } from '@/features/events/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getEventBySlugForSedeSlug: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/events/application/get-event-by-slug', () => ({
  getEventBySlugForSedeSlug: useCase.getEventBySlugForSedeSlug,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebSedeEventoPage from './page';

function params(sede: string, slug: string) {
  return { params: Promise.resolve({ sede, slug }) };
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

describe('WebSedeEventoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useCase.getEventBySlugForSedeSlug.mockResolvedValue({
      sede,
      event: makePublicEvent({ sedeIds: ['sede-1'] }),
      timezone: 'UTC',
    });
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra el detalle del evento de esa sede', async () => {
    render(await WebSedeEventoPage(params('templo', 'evento-uno')));

    expect(useCase.getEventBySlugForSedeSlug).toHaveBeenCalledWith('templo', 'evento-uno');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Evento uno');
    expect(screen.getByRole('link', { name: 'Volver a eventos de Templo' })).toHaveAttribute(
      'href',
      '/web/templo/eventos',
    );
  });

  it('da 404 si el evento no pertenece a la sede', async () => {
    useCase.getEventBySlugForSedeSlug.mockResolvedValue(null);

    await expect(WebSedeEventoPage(params('templo', 'otro'))).rejects.toThrow('NOT_FOUND');
  });
});
