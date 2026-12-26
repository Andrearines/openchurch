import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEvent } from '../../__tests__/fixtures';
import { EventsCalendar } from '../events-calendar';

const actions = vi.hoisted(() => ({ deleteEvent: vi.fn() }));

vi.mock('../../actions/event-actions', () => ({
  deleteEventAction: actions.deleteEvent,
}));

const MONTH = new Date('2026-12-01T00:00:00.000Z');
const TODAY_EVENT = new Date('2026-12-24T15:00:00.000Z');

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

describe('EventsCalendar — eliminación', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-24T15:00:00.000Z'));
    vi.clearAllMocks();
    actions.deleteEvent.mockResolvedValue({ error: null, success: 'Evento eliminado.' });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function renderCalendar(canManage = true, events = [makeEvent({ id: 'event-1', title: 'Evento especial', startsAt: TODAY_EVENT })]) {
    return render(
      <EventsCalendar
        events={events}
        view="mes"
        anchorDate={MONTH}
        timezone="UTC"
        canManage={canManage}
      />,
    );
  }

  it('muestra Eliminar solo con permiso y la confirmación distingue Eliminar de Cancelar evento sin mutar al cancelar', () => {
    renderCalendar(false);
    expect(screen.queryByRole('button', { name: /Eliminar/ })).toBeNull();

    renderCalendar(true);
    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar Evento especial' })[0]);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Eliminar evento');
    expect(dialog).toHaveTextContent('«Evento especial»');
    expect(dialog).toHaveTextContent('Cancelar evento');
    expect(within(dialog).getByRole('button', { name: 'Eliminar evento' })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Cancelar evento' })).toBeNull();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(actions.deleteEvent).not.toHaveBeenCalled();
    expect(screen.getAllByRole('link', { name: /Evento especial/ }).length).toBeGreaterThan(0);
  });

  it('muestra pending, no borra de forma optimista y deja el estado vacío al eliminar el último evento', async () => {
    let resolveAction!: (value: { error: string | null; success: string | null }) => void;
    actions.deleteEvent.mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );
    renderCalendar(true);

    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar Evento especial' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar evento' }));

    expect(await screen.findByRole('button', { name: 'Procesando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getAllByRole('link', { name: /Evento especial/ }).length).toBeGreaterThan(0);

    await act(async () => {
      resolveAction({ error: null, success: 'Evento eliminado.' });
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Evento eliminado.');
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar Evento especial' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Evento especial/ })).toBeNull();
    expect(screen.getByText('No hay eventos en este periodo para el ámbito elegido.')).toBeVisible();
    expect(screen.getByText('No hay eventos para este día.')).toBeVisible();
    expect(actions.deleteEvent).toHaveBeenCalledTimes(1);
    const [, formData] = actions.deleteEvent.mock.calls[0] as [unknown, FormData];
    expect(formData.get('eventId')).toBe('event-1');
  });

  it('muestra el error en línea con foco, cierra el diálogo y conserva el evento', async () => {
    actions.deleteEvent.mockResolvedValue({
      error: 'No tienes permiso para gestionar todas las sedes implicadas.',
      success: null,
    });
    renderCalendar(true);

    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar Evento especial' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar evento' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No tienes permiso para gestionar todas las sedes implicadas.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getAllByRole('link', { name: /Evento especial/ }).length).toBeGreaterThan(0);
  });

  it('un rechazo de la acción muestra error genérico sin retirar el evento', async () => {
    actions.deleteEvent.mockRejectedValue(new Error('fallo de red'));
    renderCalendar(true);

    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar Evento especial' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar evento' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar el evento. Inténtalo de nuevo.');
    expect(alert).not.toHaveTextContent('fallo de red');
    expect(screen.getAllByRole('link', { name: /Evento especial/ }).length).toBeGreaterThan(0);
  });
});
