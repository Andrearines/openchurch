import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatAmount } from '@/features/donations/domain/donation';
import { makeSummary, sedeFixture } from '../../__tests__/fixtures';
import { PanelDashboard } from '../panel-dashboard';

describe('PanelDashboard', () => {
  it('muestra la identidad real de la iglesia y su logo desde RustFS', () => {
    const { container } = render(<PanelDashboard summary={makeSummary()} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Panel de Iglesia Gracia' }),
    ).toBeVisible();
    expect(screen.getByText(/Moneda USD · Zona horaria America\/Bogota/)).toBeVisible();
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      '/api/assets/logos/gracia.png',
    );
  });

  it('muestra cifras reales y el gráfico real de donaciones confirmadas sin datos de ejemplo', () => {
    const { container } = render(<PanelDashboard summary={makeSummary()} />);

    expect(container.textContent).not.toMatch(/Datos de ejemplo|Cifra ilustrativa|—/);
    expect(screen.getByText('Publicaciones')).toBeVisible();
    expect(screen.getByText('Prédicas')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Donaciones confirmadas por mes' })).toBeVisible();
    expect(
      screen.getByText('Últimos 12 meses · Solo donaciones confirmadas · Moneda USD'),
    ).toBeVisible();
    expect(screen.getByText(formatAmount(50, 'USD').replace(/\s+/g, ' '))).toBeVisible();
    expect(
      screen.getByRole('img', {
        name: /donaciones confirmadas por mes.*últimos 12 meses.*USD/i,
      }),
    ).toBeVisible();
  });

  it('dibuja el gráfico mensual con una sola serie bg-primary sin series inventadas', () => {
    render(<PanelDashboard summary={makeSummary()} />);

    const chart = screen.getByRole('img');
    expect(chart.querySelectorAll('.bg-primary').length).toBeGreaterThan(0);
    expect(chart.querySelectorAll('.bg-secondary').length).toBe(0);
    expect(chart.querySelectorAll('.bg-tertiary').length).toBe(0);
  });

  it('muestra el superadministrador global sin inventar acceso ni 2FA', () => {
    render(<PanelDashboard summary={makeSummary()} />);

    expect(screen.getByText('Luis Gómez')).toBeVisible();
    expect(screen.getByText('admin@gracia.org')).toBeVisible();
    expect(screen.getAllByText('Superadministrador').length).toBeGreaterThan(0);
    expect(screen.queryByText(/último acceso/i)).toBeNull();
    expect(screen.queryByText(/2fa/i)).toBeNull();
  });

  it('el listado de administradores usa UserAvatar sin iniciales ni perder nombre, correo o rol', () => {
    const { container } = render(<PanelDashboard summary={makeSummary()} />);

    expect(container.querySelector('svg.lucide-user-round')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('heading', { name: 'Administradores y roles' })).toBeVisible();
    expect(screen.getByText('Luis Gómez')).toBeVisible();
    expect(screen.getByText('admin@gracia.org')).toBeVisible();
    expect(screen.getAllByText('Superadministrador').length).toBeGreaterThan(0);
    expect(container.querySelector('svg.lucide-user-round')?.parentElement?.textContent).toBe('');
  });

  it('habla de cuentas bancarias por sede y nunca de pasarelas', () => {
    const { container } = render(<PanelDashboard summary={makeSummary()} />);

    expect(screen.getAllByText(/cuenta bancaria/i).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/stripe|paypal/i);
    expect(screen.getByText('Cuentas bancarias')).toBeVisible();
    expect(screen.getAllByText('Próximamente').length).toBeGreaterThan(0);
  });

  it('acota la cabecera y los datos a una sede', () => {
    render(
      <PanelDashboard
        summary={makeSummary({ scope: { kind: 'sede', sedeId: sedeFixture.id } })}
      />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: `Panel de ${sedeFixture.name}` }),
    ).toBeVisible();
    expect(screen.getAllByText(sedeFixture.pastorName).length).toBeGreaterThan(0);
    expect(screen.getAllByText(sedeFixture.pastorEmail).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bogotá').length).toBeGreaterThan(0);
    expect(screen.getByText('Usuarios de la sede')).toBeVisible();
  });
});
