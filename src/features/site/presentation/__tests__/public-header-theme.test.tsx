import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, THEME_SWITCHING_ATTRIBUTE } from '@/components/ui/theme';
import { PublicHeader } from '../public-header';

beforeEach(() => {
  localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute(THEME_SWITCHING_ATTRIBUTE);
  root.style.colorScheme = '';
  root.setAttribute('data-theme', 'light');
});

describe('PublicHeader con tema', () => {
  it('conserva marca, logo y navegación accesible con targets de 44 px', () => {
    render(<PublicHeader name="Iglesia Gracia" logoUrl="/api/assets/logos/gracia.png" />);

    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
    expect(document.querySelector('img')).toHaveAttribute('src', '/api/assets/logos/gracia.png');
    expect(screen.getByRole('navigation', { name: 'Sitio público' })).toBeVisible();
    for (const [name, href] of [
      ['Inicio', '/web'],
      ['Sedes', '/web#sedes'],
      ['Ofrendas', '/web/ofrendar'],
    ] as const) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      expect(link.className).toContain('min-h-11');
    }
  });

  it('ofrece el mismo cambio de tema accesible que el AppBar', async () => {
    render(<PublicHeader name="Iglesia Gracia" logoUrl={null} />);

    const toggle = screen.getByRole('button', { name: 'Tema claro activo. Cambiar a tema oscuro' });
    expect(toggle.className).toContain('h-11 w-11');
    expect(toggle.querySelector('svg.lucide-moon')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(toggle);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    await waitFor(() =>
      expect(document.documentElement).not.toHaveAttribute(THEME_SWITCHING_ATTRIBUTE),
    );
    expect(screen.getByRole('button', { name: 'Tema oscuro activo. Cambiar a tema claro' })).toBeVisible();
  });

  it('usa hairline y superficie, sin blur ni ocultamiento por overflow', () => {
    const { container } = render(<PublicHeader name="Iglesia Gracia" logoUrl={null} />);

    const header = container.querySelector('header');
    expect(header?.className).toContain('border-b border-line');
    expect(header?.className).toContain('bg-surface');
    expect(header?.className).not.toContain('backdrop-blur');
    expect(header?.className).not.toContain('overflow-hidden');
    expect(container.querySelector('svg.lucide-church')).not.toBeNull();
  });
});
