import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent } from '@/features/events/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getEventBySlug: vi.fn() }));
const navigation = vi.hoisted(() => ({ notFound: vi.fn() }));

vi.mock('@/features/events/application/get-event-by-slug', () => ({
  getEventBySlug: useCase.getEventBySlug,
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound }));

import WebEventoPage from './page';

function params(slug: string): { params: Promise<{ slug: string }> } {
  return { params: Promise.resolve({ slug }) };
}

describe('WebEventoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useCase.getEventBySlug.mockResolvedValue({
      event: makePublicEvent({ location: null }),
      timezone: 'UTC',
    });
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
  });

  it('muestra detalle con params async, portada y lugar por confirmar', async () => {
    const { container } = render(await WebEventoPage(params('evento-uno')));

    expect(useCase.getEventBySlug).toHaveBeenCalledWith('evento-uno', null);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Evento uno');
    expect(screen.getByText(/Lugar por confirmar/)).toBeVisible();
    expect(screen.getByText(/20 de diciembre de 2026/).className).toContain('tabular-nums');
    expect(container.querySelector('[role="grid"]')).toBeNull();
  });

  it('da 404 para cancelados o slugs inexistentes', async () => {
    useCase.getEventBySlug.mockResolvedValue(null);

    await expect(WebEventoPage(params('cancelado'))).rejects.toThrow('NOT_FOUND');
    expect(navigation.notFound).toHaveBeenCalledTimes(1);
  });
});
