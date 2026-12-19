import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePublicEvent } from '@/features/events/__tests__/fixtures';

const useCase = vi.hoisted(() => ({ getUpcomingEvents: vi.fn() }));

vi.mock('@/features/events/application/get-upcoming-events', () => ({
  getUpcomingEvents: useCase.getUpcomingEvents,
}));

import WebEventosPage from './page';

function params(month?: string): { searchParams: Promise<{ month?: string }> } {
  return { searchParams: Promise.resolve(month ? { month } : {}) };
}

describe('WebEventosPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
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
});
