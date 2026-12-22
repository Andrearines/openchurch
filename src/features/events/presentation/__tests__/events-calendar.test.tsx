import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeEvent } from '../../__tests__/fixtures';
import { EventsCalendar } from '../events-calendar';

const MONTH = new Date('2026-12-01T00:00:00.000Z');

describe('EventsCalendar', () => {
  it('muestra rejilla mensual con fechas tabular-nums y eventos editables', () => {
    render(
      <EventsCalendar
        events={[makeEvent({ sedeIds: ['sede-1'] })]}
        month={MONTH}
        canManage
      />,
    );

    expect(screen.getByRole('grid')).toBeVisible();
    expect(screen.getByRole('heading', { name: /diciembre de 2026/ }).className).toContain(
      'tabular-nums',
    );
    expect(screen.getByRole('link', { name: /Evento uno/ })).toHaveAttribute(
      'href',
      '/admin/eventos/event-1/editar',
    );
    const previous = screen.getByRole('link', { name: 'Mes anterior' });
    const next = screen.getByRole('link', { name: 'Mes siguiente' });
    expect(previous).toBeVisible();
    expect(next).toBeVisible();
    for (const arrow of [previous, next]) {
      expect(arrow.className).toContain('min-h-11');
      expect(arrow.className).toContain('min-w-11');
      expect(arrow.className).toContain('focus-visible:ring-2');
    }
    expect(screen.getByRole('link', { name: 'Nuevo evento' }).className).toContain('min-h-11');
  });

  it('muestra conteos distintos por estado sobre todos los eventos del mes', () => {
    render(
      <EventsCalendar
        events={[
          makeEvent({ id: 'e1', status: 'scheduled' }),
          makeEvent({ id: 'e2', status: 'scheduled' }),
          makeEvent({ id: 'e3', status: 'cancelled' }),
        ]}
        month={MONTH}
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
        month={MONTH}
        canManage={false}
      />,
    );

    expect(screen.getByText('Cancelados incluidos')).toBeVisible();
    expect(container.querySelector('[role="gridcell"]')?.className).not.toMatch(/shadow|blur/);
  });

  it('estado vacío cálido', () => {
    render(<EventsCalendar events={[]} month={MONTH} canManage={false} />);
    expect(screen.getByText(/No hay eventos en este mes/)).toBeVisible();
  });
});
