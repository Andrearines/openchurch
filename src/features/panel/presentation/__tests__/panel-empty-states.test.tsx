import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  emptyChartMonthsFixture,
  makeSummary,
  sedeFixture,
} from '../../__tests__/fixtures';
import type { PanelScope } from '../../domain/panel-summary';
import { PanelDashboard } from '../panel-dashboard';

interface EmptyMetricCase {
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  href: string;
  scope: PanelScope;
  countOverrides: Parameters<typeof makeSummary>[1];
  tileNote: string;
}

const cases: EmptyMetricCase[] = [
  {
    id: 'sedes',
    title: 'Aún no hay sedes registradas',
    description: 'Crea la primera sede para verla aquí.',
    actionLabel: 'Gestionar sedes',
    href: '/admin/sedes',
    scope: { kind: 'global' },
    countOverrides: { sedes: 0 },
    tileNote: 'Datos reales de tu instalación',
  },
  {
    id: 'users-global',
    title: 'Aún no hay usuarios en este ámbito',
    description: 'Invita al primer usuario para verlo aquí.',
    actionLabel: 'Gestionar usuarios',
    href: '/admin/usuarios',
    scope: { kind: 'global' },
    countOverrides: { users: 0 },
    tileNote: 'Solo usuarios globales',
  },
  {
    id: 'users-sede',
    title: 'Aún no hay usuarios en este ámbito',
    description: 'Invita al primer usuario para verlo aquí.',
    actionLabel: 'Gestionar usuarios',
    href: '/admin/usuarios',
    scope: { kind: 'sede', sedeId: sedeFixture.id },
    countOverrides: { users: 0 },
    tileNote: 'Asignados a esta sede',
  },
  {
    id: 'posts',
    title: 'Aún no hay publicaciones',
    description: 'Añade tu primer artículo para verlo aquí.',
    actionLabel: 'Añadir publicación',
    href: '/admin/blog/nuevo',
    scope: { kind: 'global' },
    countOverrides: { posts: 0 },
    tileNote: 'Solo publicaciones globales · incluye borradores',
  },
  {
    id: 'sermons',
    title: 'Aún no hay prédicas',
    description: 'Añade tu primera prédica con su audio para verla aquí.',
    actionLabel: 'Añadir prédica',
    href: '/admin/predicas/nuevo',
    scope: { kind: 'global' },
    countOverrides: { sermons: 0 },
    tileNote: 'Solo prédicas globales · incluye borradores',
  },
  {
    id: 'events',
    title: 'Aún no hay eventos',
    description: 'Añade el primer evento para verlo aquí.',
    actionLabel: 'Añadir evento',
    href: '/admin/eventos/nuevo',
    scope: { kind: 'sede', sedeId: sedeFixture.id },
    countOverrides: { events: 0 },
    tileNote: 'Compartidos con esta sede · incluye cancelados',
  },
  {
    id: 'projects',
    title: 'Aún no hay proyectos',
    description: 'Añade tu primer proyecto o campaña para verlo aquí.',
    actionLabel: 'Añadir proyecto',
    href: '/admin/proyectos/nuevo',
    scope: { kind: 'sede', sedeId: sedeFixture.id },
    countOverrides: { projects: 0 },
    tileNote: 'Proyectos de esta sede',
  },
  {
    id: 'donations',
    title: 'Aún no hay donaciones confirmadas',
    description:
      'Cuando confirmes la primera ofrenda, verás aquí su total. Solo se muestran donaciones confirmadas.',
    actionLabel: 'Ver donaciones',
    href: '/admin/donaciones',
    scope: { kind: 'sede', sedeId: sedeFixture.id },
    countOverrides: { confirmedDonations: { count: 0, totalAmount: 0 } },
    tileNote: 'Total confirmado',
  },
];

describe('PanelDashboard · estados vacíos accesibles por métrica', () => {
  it.each(cases)(
    'muestra el EmptyState de $id con heading, descripción y enlace accesible',
    ({ title, description, actionLabel, href, scope, countOverrides, tileNote }) => {
      render(<PanelDashboard summary={makeSummary({ scope }, countOverrides)} />);

      const heading = screen.getByRole('heading', { level: 2, name: title });
      expect(heading).toBeVisible();

      const emptySection = heading.closest('[data-state="empty"]');
      expect(emptySection).not.toBeNull();
      expect(emptySection).toHaveTextContent(description);

      const link = within(emptySection as HTMLElement).getByRole('link', { name: actionLabel });
      expect(link).toHaveAttribute('href', href);
      expect(link.className).toContain('min-h-11');
      expect(link.className).toContain('text-primary');
      expect(link.className).toContain('focus-visible:ring-2');
      expect(link.className).toContain('focus-visible:ring-primary');

      expect(screen.queryByText(tileNote, { exact: false })).toBeNull();
      expect(within(emptySection as HTMLElement).queryByText('0')).toBeNull();
    },
  );

  it('conserva la StatTile real cuando la métrica tiene registros', () => {
    render(<PanelDashboard summary={makeSummary({}, { posts: 3 })} />);

    expect(screen.queryByRole('heading', { level: 2, name: 'Aún no hay publicaciones' })).toBeNull();
    expect(screen.getByText('Publicaciones')).toBeVisible();
    expect(screen.getByText('3')).toBeVisible();
    expect(screen.getByText('Solo publicaciones globales · incluye borradores')).toBeVisible();
  });

  it('muestra el estado vacío del gráfico sin role="img" ni barras y enlaza a donaciones', () => {
    const { container } = render(
      <PanelDashboard summary={makeSummary({}, { confirmedDonations: { count: 0, totalAmount: 0 } })} />,
    );

    const heading = screen.getByRole('heading', {
      level: 2,
      name: 'Aún no hay donaciones confirmadas en los últimos 12 meses',
    });
    expect(heading).toBeVisible();
    const emptySection = heading.closest('[data-state="empty"]');
    expect(emptySection).not.toBeNull();
    expect(emptySection).toHaveTextContent(
      'Cuando confirmes la primera ofrenda, verás aquí su evolución mensual. Solo se muestran donaciones confirmadas.',
    );

    const link = screen.getByRole('link', { name: 'Ver donaciones' });
    expect(link).toHaveAttribute('href', '/admin/donaciones');
    expect(link.className).toContain('min-h-11');
    expect(link.className).toContain('text-primary');
    expect(link.className).toContain('focus-visible:ring-2');
    expect(link.className).toContain('focus-visible:ring-primary');

    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('.bg-primary')).toBeNull();
  });

  it('muestra el EmptyState del gráfico cuando los meses están todos en cero', () => {
    expect(emptyChartMonthsFixture).toHaveLength(12);
    render(<PanelDashboard summary={makeSummary({ chartMonths: emptyChartMonthsFixture })} />);

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Aún no hay donaciones confirmadas en los últimos 12 meses',
      }),
    ).toBeVisible();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('nunca pinta datos de ejemplo, cifras ilustrativas ni guiones como cifra', () => {
    const { container } = render(<PanelDashboard summary={makeSummary()} />);

    expect(container.textContent).not.toMatch(/Datos de ejemplo|Cifra ilustrativa|Ilustración de doce meses|Aportes por mes/);
    expect(container.textContent).not.toContain('—');
  });

  it('en una instalación global nueva muestra los vacíos de publicaciones, prédicas y gráfico', () => {
    render(
      <PanelDashboard
        summary={makeSummary(
          {},
          {
            sedes: 1,
            users: 1,
            posts: 0,
            sermons: 0,
            confirmedDonations: { count: 0, totalAmount: 0 },
          },
        )}
      />,
    );

    expect(screen.getAllByText('Sedes').length).toBeGreaterThan(0);
    expect(screen.getByText('Usuarios')).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay publicaciones' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay prédicas' })).toBeVisible();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Aún no hay donaciones confirmadas en los últimos 12 meses',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Añadir publicación' })).toHaveAttribute(
      'href',
      '/admin/blog/nuevo',
    );
    expect(screen.getByRole('link', { name: 'Añadir prédica' })).toHaveAttribute(
      'href',
      '/admin/predicas/nuevo',
    );
    expect(screen.getByRole('link', { name: 'Ver donaciones' })).toHaveAttribute(
      'href',
      '/admin/donaciones',
    );
    expect(screen.queryByText('0')).toBeNull();
  });

  it('en una sede nueva muestra los cuatro vacíos sin errores', () => {
    render(
      <PanelDashboard
        summary={makeSummary(
          { scope: { kind: 'sede', sedeId: sedeFixture.id } },
          {
            users: 0,
            events: 0,
            projects: 0,
            confirmedDonations: { count: 0, totalAmount: 0 },
          },
        )}
      />,
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Aún no hay usuarios en este ámbito' }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay eventos' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Aún no hay proyectos' })).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Aún no hay donaciones confirmadas' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Gestionar usuarios' })).toHaveAttribute(
      'href',
      '/admin/usuarios',
    );
    expect(screen.getByRole('link', { name: 'Añadir evento' })).toHaveAttribute(
      'href',
      '/admin/eventos/nuevo',
    );
    expect(screen.getByRole('link', { name: 'Añadir proyecto' })).toHaveAttribute(
      'href',
      '/admin/proyectos/nuevo',
    );
    expect(screen.queryByText('0')).toBeNull();
  });
});
