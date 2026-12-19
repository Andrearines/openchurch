import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_SCRIPT } from '@/components/providers/theme-script';
import { ThemeToggle } from '../theme-toggle';
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY, THEME_SWITCHING_ATTRIBUTE } from '../theme';

beforeEach(() => {
  localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute(THEME_SWITCHING_ATTRIBUTE);
  root.style.colorScheme = '';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ThemeToggle', () => {
  it('lee el tema resuelto por el script y comunica acción y estado', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.style.colorScheme = 'dark';

    render(<ThemeToggle />);

    const button = screen.getByRole('button', { name: 'Tema oscuro activo. Cambiar a tema claro' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button.className).toContain('h-11 w-11');
    expect(button.querySelector('svg.lucide-sun')).not.toBeNull();
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('el icono acompaña al estado del tema sin sustituir el nombre accesible', () => {
    document.documentElement.setAttribute('data-theme', 'light');

    const { container } = render(<ThemeToggle />);
    const button = screen.getByRole('button', { name: 'Tema claro activo. Cambiar a tema oscuro' });
    expect(container.querySelector('svg.lucide-moon')).not.toBeNull();
    expect(button).toHaveAttribute('title', 'Tema claro activo. Cambiar a tema oscuro');

    fireEvent.click(button);
    expect(container.querySelector('svg.lucide-sun')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Tema oscuro activo. Cambiar a tema claro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('alterna el tema, persiste la elección y aplica/retira la guardia', async () => {
    document.documentElement.setAttribute('data-theme', 'light');
    const changes: string[] = [];
    window.addEventListener(THEME_CHANGE_EVENT, (event) => {
      changes.push((event as CustomEvent<string>).detail);
    });

    render(<ThemeToggle />);
    const button = screen.getByRole('button');
    fireEvent.click(button);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement).toHaveAttribute(THEME_SWITCHING_ATTRIBUTE);
    expect(changes).toEqual(['dark']);
    expect(screen.getByRole('button', { name: 'Tema oscuro activo. Cambiar a tema claro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await waitFor(() =>
      expect(document.documentElement).not.toHaveAttribute(THEME_SWITCHING_ATTRIBUTE),
    );

    fireEvent.click(screen.getByRole('button'));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('la elección se conserva tras recargar con el script del layout', () => {
    document.documentElement.setAttribute('data-theme', 'light');
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      media: '(prefers-color-scheme: dark)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    const first = render(<ThemeToggle />);
    fireEvent.click(screen.getByRole('button'));
    first.unmount();

    new Function(THEME_SCRIPT)();
    render(<ThemeToggle />);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByRole('button', { name: 'Tema oscuro activo. Cambiar a tema claro' })).toBeVisible();
  });

  it('sincroniza cambios del sistema y de otras pestañas', () => {
    document.documentElement.setAttribute('data-theme', 'light');
    render(<ThemeToggle />);

    act(() => window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: 'dark' })));
    expect(screen.getByRole('button', { name: 'Tema oscuro activo. Cambiar a tema claro' })).toBeVisible();

    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    document.documentElement.setAttribute('data-theme', 'light');
    act(() => window.dispatchEvent(new Event('storage')));
    expect(screen.getByRole('button', { name: 'Tema claro activo. Cambiar a tema oscuro' })).toBeVisible();
  });
});
