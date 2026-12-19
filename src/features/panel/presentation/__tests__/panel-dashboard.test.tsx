import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEMO_DATA_LABEL } from '@/data/demo/panel';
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

  it('etiqueta como datos de ejemplo los módulos sin tabla y el gráfico', () => {
    render(<PanelDashboard summary={makeSummary()} />);

    expect(screen.getAllByText(DEMO_DATA_LABEL)).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'Aportes por mes' })).toBeVisible();
    expect(screen.getByRole('img', { name: /gráfico mensual de ejemplo/i })).toBeVisible();
  });

  it('dibuja el gráfico mensual solo con clases de color de los tokens', () => {
    render(<PanelDashboard summary={makeSummary()} />);

    const chart = screen.getByRole('img');
    expect(chart.querySelectorAll('.bg-primary').length).toBeGreaterThan(0);
    expect(chart.querySelectorAll('.bg-secondary').length).toBeGreaterThan(0);
    expect(chart.querySelectorAll('.bg-tertiary').length).toBeGreaterThan(0);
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
