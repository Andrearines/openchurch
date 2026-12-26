import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makePublicEvent } from '../../__tests__/fixtures';
import { EventCard } from '../event-card';
import { PublicEventsCalendar } from '../public-events-calendar';
import { EventsEmptyState } from '../events-empty-state';

const MONTH = new Date('2026-12-01T00:00:00.000Z');
const TZ = 'UTC';

describe('componentes públicos de eventos', () => {
  it('la tarjeta muestra fecha tabular, portada con alt y lugar por confirmar', () => {
    render(
      <EventCard
        event={makePublicEvent({ coverKey: 'events/a.png', location: null })}
        href="/web/eventos/evento-uno"
        timezone={TZ}
      />,
    );

    expect(screen.getByRole('link')).toHaveAttribute('href', '/web/eventos/evento-uno');
    expect(screen.getByAltText('Portada de Evento uno')).toHaveAttribute(
      'src',
      '/api/assets/events/a.png',
    );
    expect(screen.getByText(/Lugar por confirmar/)).toBeVisible();
    expect(screen.getByText(/20 de diciembre de 2026/).className).toContain('tabular-nums');
  });

  it('la rejilla enlaza al detalle y navega entre periodos con view y date', () => {
    render(
      <PublicEventsCalendar
        events={[makePublicEvent()]}
        view="mes"
        anchorDate={MONTH}
        timezone={TZ}
        baseHref="/web/eventos"
      />,
    );

    expect(screen.getByRole('grid')).toBeVisible();
    const detailLinks = screen.getAllByRole('link', { name: /Evento uno/ });
    expect(detailLinks.length).toBeGreaterThan(0);
    for (const link of detailLinks) {
      expect(link).toHaveAttribute('href', '/web/eventos/evento-uno');
    }
    expect(screen.getByRole('link', { name: 'Mes anterior' })).toHaveAttribute(
      'href',
      '/web/eventos?view=mes&date=2026-11-01',
    );
    expect(screen.getByRole('link', { name: 'Mes siguiente' })).toHaveAttribute(
      'href',
      '/web/eventos?view=mes&date=2027-01-01',
    );
    expect(screen.getByRole('link', { name: 'Mes' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Semana' })).toHaveAttribute(
      'href',
      '/web/eventos?view=semana&date=2026-12-01',
    );
    expect(screen.getByRole('link', { name: '3 días' })).toHaveAttribute(
      'href',
      '/web/eventos?view=tres-dias&date=2026-12-01',
    );
    fireEvent.click(screen.getByRole('button', { name: /^domingo 20 de diciembre de 2026.*1 evento/ }));
    expect(screen.getAllByRole('link', { name: /Evento uno/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Eliminar/ })).toBeNull();
  });

  it('estado vacío cálido', () => {
    render(<EventsEmptyState />);
    expect(screen.getByText(/Todavía no hay eventos programados/)).toBeVisible();
  });
});
