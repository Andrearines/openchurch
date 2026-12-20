import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { Breadcrumbs } from '../breadcrumbs';

const pathname = vi.hoisted(() => ({ value: '/admin/sedes/central' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }));

const sede: ActiveScope = { kind: 'sede', slug: 'central', sedeId: 'sede-1', name: 'Central' };
const globalScope: ActiveScope = { kind: 'global' };

beforeEach(() => {
  pathname.value = '/admin/sedes/central';
});

describe('Breadcrumbs', () => {
  it('muestra la ruta y el ámbito reales con migas enlazadas y página actual', () => {
    render(<Breadcrumbs scope={sede} />);
    const nav = screen.getByRole('navigation', { name: 'Migas de pan' });

    expect(within(nav).getByRole('link', { name: 'Panel' })).toHaveAttribute(
      'href',
      '/admin/panel',
    );
    expect(within(nav).getByRole('link', { name: 'Sedes' })).toHaveAttribute('href', '/admin/sedes');
    expect(within(nav).getByText('Central')).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getAllByRole('link')).toHaveLength(2);
  });

  it('usa la sección real en acciones y rutas con parámetros', () => {
    pathname.value = '/admin/blog/nuevo';
    render(<Breadcrumbs scope={globalScope} />);
    const nav = screen.getByRole('navigation', { name: 'Migas de pan' });

    expect(within(nav).getByRole('link', { name: 'Blog' })).toHaveAttribute('href', '/admin/blog');
    expect(within(nav).getByText('Nuevo')).toHaveAttribute('aria-current', 'page');
    expect(nav.querySelectorAll('svg.lucide-chevron-right')).toHaveLength(2);
    expect(nav.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('los enlaces son objetivos de al menos 44 px', () => {
    pathname.value = '/admin/usuarios';
    render(<Breadcrumbs scope={globalScope} />);
    for (const link of screen.getAllByRole('link')) expect(link.className).toContain('min-h-11');
  });

  it('no renderiza nada fuera del panel de administración', () => {
    pathname.value = '/web/blog';
    const { container } = render(<Breadcrumbs scope={globalScope} />);
    expect(container.firstChild).toBeNull();
  });
});
