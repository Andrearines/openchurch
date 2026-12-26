import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEvent } from '../../__tests__/fixtures';
import { formatEventTime } from '../event-card';
import { CalendarView } from '../calendar-view';

function utc(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

describe('CalendarView', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T15:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra las vistas Semana, Mes y 3 días como enlaces con aria-current en la activa', () => {
    const { container } = render(
      <CalendarView
        events={[]}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );

    const finalOptions = screen.getByRole('navigation', { name: 'Vistas del calendario' });
    const semana = within(finalOptions).getByRole('link', { name: 'Semana' });
    const mes = within(finalOptions).getByRole('link', { name: 'Mes' });
    const tresDias = within(finalOptions).getByRole('link', { name: '3 días' });

    expect(mes).toHaveAttribute('aria-current', 'page');
    expect(semana).not.toHaveAttribute('aria-current');
    expect(tresDias).not.toHaveAttribute('aria-current');
    expect(semana).toHaveAttribute('href', '/web/eventos?view=semana&date=2026-12-01');
    expect(mes).toHaveAttribute('href', '/web/eventos?view=mes&date=2026-12-01');
    expect(tresDias).toHaveAttribute('href', '/web/eventos?view=tres-dias&date=2026-12-01');
    for (const option of [semana, mes, tresDias]) {
      expect(option.className).toContain('min-h-11');
      expect(option.className).toContain('focus-visible:ring-2');
    }

    expect(screen.getByRole('heading', { level: 2, name: 'diciembre de 2026' }).className).toContain(
      'tabular-nums',
    );
    const icons = container.querySelectorAll('svg');
    expect(icons.length).toBeGreaterThan(0);
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });

  it('navega por unidad de vista y ofrece Hoy anclado a la zona horaria', () => {
    const { rerender } = render(
      <CalendarView
        events={[]}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="America/Bogota"
        baseHref="/admin/eventos"
      />,
    );

    const previous = screen.getByRole('link', { name: 'Mes anterior' });
    const next = screen.getByRole('link', { name: 'Mes siguiente' });
    expect(previous).toHaveAttribute('href', '/admin/eventos?view=mes&date=2026-11-01');
    expect(next).toHaveAttribute('href', '/admin/eventos?view=mes&date=2027-01-01');
    for (const arrow of [previous, next]) {
      expect(arrow.className).toContain('min-h-11');
      expect(arrow.className).toContain('min-w-11');
      expect(arrow.className).toContain('focus-visible:ring-2');
    }
    expect(screen.getByRole('link', { name: 'Hoy' })).toHaveAttribute(
      'href',
      '/admin/eventos?view=mes&date=2026-12-24',
    );
    expect(screen.getByRole('link', { name: 'Hoy' }).className).toContain('min-h-11');

    rerender(
      <CalendarView
        events={[]}
        view="semana"
        anchorDate={utc('2026-12-20')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );
    expect(screen.getByRole('link', { name: 'Semana anterior' })).toHaveAttribute(
      'href',
      '/web/eventos?view=semana&date=2026-12-13',
    );
    expect(screen.getByRole('link', { name: 'Semana siguiente' })).toHaveAttribute(
      'href',
      '/web/eventos?view=semana&date=2026-12-27',
    );
    expect(
      screen.getByRole('heading', { level: 2, name: '14 – 20 de diciembre de 2026' }),
    ).toBeVisible();

    rerender(
      <CalendarView
        events={[]}
        view="tres-dias"
        anchorDate={utc('2026-12-30')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );
    expect(screen.getByRole('link', { name: '3 días anteriores' })).toHaveAttribute(
      'href',
      '/web/eventos?view=tres-dias&date=2026-12-27',
    );
    expect(screen.getByRole('link', { name: '3 días siguientes' })).toHaveAttribute(
      'href',
      '/web/eventos?view=tres-dias&date=2027-01-02',
    );
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: '30 de diciembre de 2026 – 1 de enero de 2027',
      }),
    ).toBeVisible();
  });

  it('usa rejillas responsive 2/4/7 en Semana, 2/3 en 3 días y 7 en Mes', () => {
    const { container, rerender } = render(
      <CalendarView
        events={[]}
        view="semana"
        anchorDate={utc('2026-12-20')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );
    const weekGrid = screen.getByRole('grid');
    expect(weekGrid.className).toContain('grid-cols-2');
    expect(weekGrid.className).toContain('sm:grid-cols-4');
    expect(weekGrid.className).toContain('lg:grid-cols-7');
    expect(screen.getAllByRole('gridcell')).toHaveLength(7);

    rerender(
      <CalendarView
        events={[]}
        view="tres-dias"
        anchorDate={utc('2026-12-20')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );
    const threeGrid = screen.getByRole('grid');
    expect(threeGrid.className).toContain('grid-cols-2');
    expect(threeGrid.className).toContain('sm:grid-cols-3');
    expect(screen.getAllByRole('gridcell')).toHaveLength(3);

    rerender(
      <CalendarView
        events={[]}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );
    const monthGrid = screen.getByRole('grid');
    expect(monthGrid.className).toContain('grid-cols-7');
    expect(screen.getAllByRole('gridcell')).toHaveLength(42);
    expect(screen.getAllByRole('columnheader')).toHaveLength(7);
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
    expect(container.innerHTML).not.toMatch(/shadow|backdrop-blur/);
  });

  it('renderiza tarjetas cuadradas, atenúa días fuera de mes y marca hoy con aria-current', () => {
    render(
      <CalendarView
        events={[]}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );

    const cells = screen.getAllByRole('gridcell');
    for (const cell of cells) {
      expect(cell.className).toContain('aspect-square');
      expect(cell.className).toContain('min-w-0');
      expect(cell.className).toMatch(/border-(line|primary)/);
      expect(cell.className).toMatch(/bg-(surface|primary-soft)/);
    }

    const outsideButton = screen.getByRole('button', {
      name: /^lunes 30 de noviembre de 2026/,
    });
    const outsideCell = outsideButton.closest('[role="gridcell"]');
    expect(outsideCell?.className).toContain('opacity-60');

    const todayButton = screen.getByRole('button', {
      name: /^jueves 24 de diciembre de 2026 \(hoy\)/,
    });
    expect(todayButton).toHaveAttribute('aria-current', 'date');
    expect(todayButton).toHaveAttribute('aria-pressed', 'true');
    expect(todayButton).toHaveAttribute('aria-label', expect.stringContaining('0 eventos'));
    expect(todayButton.closest('[role="gridcell"]')).toHaveTextContent('Hoy');
    expect(todayButton.className).toContain('focus-visible:ring-2');
    expect(todayButton.closest('[role="gridcell"]')?.className).toContain('border-primary');
    expect(todayButton.closest('[role="gridcell"]')?.className).toContain('bg-primary-soft');
  });

  it('agrupa eventos por zona horaria y muestra chips con +N y contador móvil en Mes', () => {
    const timeZone = 'America/Bogota';
    const events = [
      makeEvent({ id: 'e1', slug: 'evento-uno', startsAt: new Date('2026-12-21T02:30:00.000Z') }),
      makeEvent({ id: 'e2', slug: 'evento-dos', title: 'Evento dos', startsAt: new Date('2026-12-20T15:00:00.000Z') }),
      makeEvent({ id: 'e3', slug: 'evento-tres', title: 'Evento tres', startsAt: new Date('2026-12-20T16:00:00.000Z') }),
      makeEvent({ id: 'e4', slug: 'evento-cuatro', title: 'Evento cuatro', startsAt: new Date('2026-12-20T17:00:00.000Z') }),
    ];
    render(
      <CalendarView
        events={events}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone={timeZone}
        baseHref="/web/eventos"
        hrefForEvent={(event) => `/web/eventos/${event.slug}`}
      />,
    );

    const dayButton = screen.getByRole('button', {
      name: /^domingo 20 de diciembre de 2026: 4 eventos$/,
    });
    const cell = dayButton.closest('[role="gridcell"]') as HTMLElement;
    expect(within(cell).getByText('+2')).toBeInTheDocument();
    expect(within(cell).getByText('4')).toBeInTheDocument();
    const chip = within(cell).getByRole('link', { name: /Evento uno/ });
    expect(chip).toHaveAttribute('href', '/web/eventos/evento-uno');
    expect(chip).toHaveTextContent(formatEventTime(events[0].startsAt, timeZone));
    expect(chip.className).toContain('tabular-nums');

    expect(
      screen.getByRole('button', { name: /^lunes 21 de diciembre de 2026: 0 eventos$/ }),
    ).toBeInTheDocument();
  });

  it('selecciona un día y muestra su agenda completa con lugar y enlaces', () => {
    const events = [
      makeEvent({
        id: 'e1',
        slug: 'evento-uno',
        location: 'Salón principal',
        startsAt: new Date('2026-12-20T10:00:00.000Z'),
      }),
      makeEvent({
        id: 'e2',
        slug: 'evento-dos',
        title: 'Evento dos',
        location: null,
        startsAt: new Date('2026-12-22T15:00:00.000Z'),
      }),
    ];
    render(
      <CalendarView
        events={events}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/eventos"
        hrefForEvent={(event) => `/web/eventos/${event.slug}`}
      />,
    );

    expect(screen.getByRole('region', { name: /Agenda del día jueves 24 de diciembre de 2026/ })).toBeVisible();
    expect(screen.getByText('No hay eventos para este día.')).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: /^domingo 20 de diciembre de 2026: 1 evento$/ }),
    );
    const dayButton = screen.getByRole('button', {
      name: /^domingo 20 de diciembre de 2026: 1 evento$/,
    });
    expect(dayButton).toHaveAttribute('aria-pressed', 'true');
    expect(dayButton).toHaveAttribute('aria-label', expect.stringContaining('1 evento'));

    const agenda = screen.getByRole('region', {
      name: 'Agenda del día domingo 20 de diciembre de 2026',
    });
    const agendaLink = within(agenda).getByRole('link', { name: 'Evento uno' });
    expect(agendaLink).toHaveAttribute('href', '/web/eventos/evento-uno');
    expect(within(agenda).getByText('Salón principal')).toBeVisible();
    expect(within(agenda).getByText('10:00')).toBeVisible();
    expect(within(agenda).getByRole('heading', { level: 3 })).toHaveTextContent(
      'domingo 20 de diciembre de 2026',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /^martes 22 de diciembre de 2026: 1 evento$/ }),
    );
    const secondAgenda = screen.getByRole('region', {
      name: 'Agenda del día martes 22 de diciembre de 2026',
    });
    expect(within(secondAgenda).getByText('Lugar por confirmar')).toBeVisible();
    expect(within(secondAgenda).getByRole('link', { name: 'Evento dos' })).toHaveAttribute(
      'href',
      '/web/eventos/evento-dos',
    );

    fireEvent.click(
      screen.getByRole('button', { name: /^lunes 21 de diciembre de 2026: 0 eventos$/ }),
    );
    expect(screen.getByText('No hay eventos para este día.')).toBeVisible();
  });

  it('selecciona el ancla cuando hoy no está entre los días visibles', () => {
    render(
      <CalendarView
        events={[]}
        view="semana"
        anchorDate={utc('2026-12-20')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );

    expect(
      screen.getByRole('button', { name: /^domingo 20 de diciembre de 2026: 0 eventos$/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.queryByRole('button', { name: /^jueves 24 de diciembre de 2026 \(hoy\)/ }),
    ).toBeNull();
  });

  it('solo muestra y dispara la acción de eliminar cuando se proporciona', () => {
    const onDeleteEvent = vi.fn();
    const events = [
      makeEvent({
        id: 'event-1',
        title: 'Evento uno',
        startsAt: new Date('2026-12-24T15:00:00.000Z'),
      }),
    ];
    const { rerender } = render(
      <CalendarView
        events={events}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/eventos"
      />,
    );

    expect(screen.queryByRole('button', { name: 'Eliminar Evento uno' })).toBeNull();

    rerender(
      <CalendarView
        events={events}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/eventos"
        onDeleteEvent={onDeleteEvent}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Evento uno' }));

    expect(onDeleteEvent).toHaveBeenCalledWith(expect.objectContaining({ id: 'event-1' }));

    rerender(
      <CalendarView
        events={events}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/eventos"
        onDeleteEvent={onDeleteEvent}
        deletePending
      />,
    );
    expect(screen.getByRole('button', { name: 'Eliminar Evento uno' })).toBeDisabled();
  });

  it('respeta hrefForEvent en admin y público, y muestra mensaje vacío cálido', () => {
    const { rerender } = render(
      <CalendarView
        events={[
          makeEvent({
            id: 'event-1',
            title: 'Encuentro de jóvenes',
            status: 'cancelled',
            startsAt: new Date('2026-12-20T10:00:00.000Z'),
          }),
        ]}
        view="semana"
        anchorDate={utc('2026-12-20')}
        timezone="UTC"
        baseHref="/admin/eventos"
      />,
    );

    expect(screen.queryByRole('link', { name: /Encuentro de jóvenes/ })).toBeNull();
    expect(
      screen.getByText('Encuentro de jóvenes', { selector: 'p' }),
    ).toBeVisible();

    rerender(
      <CalendarView
        events={[
          makeEvent({
            id: 'event-1',
            title: 'Encuentro de jóvenes',
            startsAt: new Date('2026-12-20T10:00:00.000Z'),
          }),
        ]}
        view="semana"
        anchorDate={utc('2026-12-20')}
        timezone="UTC"
        baseHref="/admin/eventos"
        hrefForEvent={(event) => `/admin/eventos/${event.id}/editar`}
      />,
    );
    const editLinks = screen.getAllByRole('link', { name: /Encuentro de jóvenes/ });
    expect(editLinks.length).toBeGreaterThan(0);
    editLinks.forEach((link) =>
      expect(link).toHaveAttribute('href', '/admin/eventos/event-1/editar'),
    );

    rerender(
      <CalendarView
        events={[]}
        view="mes"
        anchorDate={utc('2026-12-01')}
        timezone="UTC"
        baseHref="/web/templo/eventos"
        emptyMessage="No hay eventos programados en este periodo."
      />,
    );
    expect(screen.getByText('No hay eventos programados en este periodo.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Semana' })).toHaveAttribute(
      'href',
      '/web/templo/eventos?view=semana&date=2026-12-01',
    );
  });
});
