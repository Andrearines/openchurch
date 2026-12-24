import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEvent } from '../../__tests__/fixtures';
import { EventsCalendar } from '../events-calendar';

const MONTH = new Date('2026-12-01T00:00:00.000Z');

describe('EventsCalendar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T15:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });
  it('muestra rejilla mensual con fechas tabular-nums y eventos editables', () => {
    render(
      <EventsCalendar
        events={[makeEvent({ sedeIds: ['sede-1'] })]}
        view="mes"
        anchorDate={MONTH}
        timezone="UTC"
        canManage
      />,
    );

    expect(screen.getByRole('grid')).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 2, name: /diciembre de 2026/ }).className,
    ).toContain('tabular-nums');
    const editLinks = screen.getAllByRole('link', { name: /Evento uno/ });
    expect(editLinks.length).toBeGreaterThan(0);
    for (const link of editLinks) {
      expect(link).toHaveAttribute('href', '/admin/eventos/event-1/editar');
    }
    const previous = screen.getByRole('link', { name: 'Mes anterior' });
    const next = screen.getByRole('link', { name: 'Mes siguiente' });
    expect(previous).toBeVisible();
    expect(next).toBeVisible();
    expect(previous).toHaveAttribute('href', '/admin/eventos?view=mes&date=2026-11-01');
    expect(next).toHaveAttribute('href', '/admin/eventos?view=mes&date=2027-01-01');
    for (const arrow of [previous, next]) {
      expect(arrow.className).toContain('min-h-11');
      expect(arrow.className).toContain('min-w-11');
      expect(arrow.className).toContain('focus-visible:ring-2');
    }
    expect(screen.getByRole('link', { name: 'Nuevo evento' }).className).toContain('min-h-11');
    expect(screen.getByRole('link', { name: 'Mes' })).toHaveAttribute('aria-current', 'page');
  });

  it('muestra conteos distintos por estado sobre todos los eventos del mes', () => {
    render(
      <EventsCalendar
        events={[
          makeEvent({ id: 'e1', status: 'scheduled' }),
          makeEvent({ id: 'e2', status: 'scheduled' }),
          makeEvent({ id: 'e3', status: 'cancelled' }),
        ]}
        view="mes"
        anchorDate={MONTH}
        timezone="UTC"
        canManage
      />,
    );

    expect(screen.getByText('Todos')).toHaveTextContent('3');
    expect(screen.getByText('Programados')).toHaveTextContent('2');
    expect(screen.getByText('Cancelados')).toHaveTextContent('1');
  });

  it('marca cancelados y estado vacío sin sombras', () => {
    const { container } = render(
      <EventsCalendar
        events={[makeEvent({ status: 'cancelled' })]}
        view="mes"
        anchorDate={MONTH}
        timezone="UTC"
        canManage={false}
      />,
    );

    expect(screen.getByText('Cancelados incluidos')).toBeVisible();
    const cell = container.querySelector('[role="gridcell"]');
    expect(cell?.className).toContain('aspect-square');
    expect(cell?.className).not.toMatch(/shadow|blur/);
  });

  it('filtra por estado y conserva el enlace de edición solo con permiso', () => {
    const events = [
      makeEvent({ id: 'e1', title: 'Evento programado', status: 'scheduled' }),
      makeEvent({ id: 'e2', title: 'Evento cancelado', status: 'cancelled' }),
    ];
    render(
      <EventsCalendar
        events={events}
        view="mes"
        anchorDate={MONTH}
        timezone="UTC"
        canManage={false}
      />,
    );

    expect(screen.queryByRole('link', { name: /Evento programado/ })).toBeNull();
    fireEvent.click(screen.getByText('Cancelados'));
    expect(screen.getByText('Cancelados incluidos')).toBeVisible();
    const cancelledDay = screen.getByRole('button', {
      name: /domingo 20 de diciembre de 2026: 1 evento/,
    });
    expect(cancelledDay).toBeVisible();
    fireEvent.click(cancelledDay);
    expect(screen.getByText('Evento cancelado', { selector: 'p' })).toBeVisible();
  });

  it('estado vacío cálido', () => {
    render(
      <EventsCalendar
        events={[]}
        view="mes"
        anchorDate={MONTH}
        timezone="UTC"
        canManage={false}
      />,
    );
    expect(screen.getByText(/No hay eventos en este periodo/)).toBeVisible();
  });
});
