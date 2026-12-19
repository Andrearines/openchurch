import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY, THEME_SWITCHING_ATTRIBUTE } from '@/components/ui/theme';
import { THEME_SCRIPT, ThemeScript } from './theme-script';

type Listener = (event: { matches: boolean }) => void;

function stubMedia(initialDark: boolean) {
  const listeners = new Set<Listener>();
  const media = {
    matches: initialDark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_type: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_type: string, listener: Listener) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', () => media);
  return {
    emit(matches: boolean) {
      media.matches = matches;
      for (const listener of listeners) listener({ matches });
    },
  };
}

function runScript() {
  new Function(THEME_SCRIPT)();
}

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

describe('script de tema', () => {
  it('es estático y se inyecta antes del contenido', () => {
    expect(THEME_SCRIPT).not.toContain('${');
    expect(THEME_SCRIPT).toContain(`'${THEME_STORAGE_KEY}'`);
    expect(THEME_SCRIPT).toContain('prefers-color-scheme: dark');
    expect(THEME_SCRIPT).not.toMatch(/fetch|document\.cookie|XMLHttpRequest/);

    const { container } = render(<ThemeScript />);
    const script = container.querySelector('script');
    expect(script?.innerHTML).toBe(THEME_SCRIPT);
  });

  it('sin preferencia guardada sigue al sistema antes del primer frame', () => {
    stubMedia(true);

    runScript();

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement).not.toHaveAttribute(THEME_SWITCHING_ATTRIBUTE);
  });

  it('sin preferencia guardada usa claro si el sistema es claro', () => {
    stubMedia(false);

    runScript();

    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('la preferencia explícita gana al sistema', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    stubMedia(true);
    runScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');

    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    stubMedia(false);
    runScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('ignora un valor guardado inválido', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    stubMedia(true);

    runScript();

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('sigue los cambios del sistema solo sin preferencia explícita', async () => {
    const media = stubMedia(false);
    runScript();
    const changes: string[] = [];
    window.addEventListener(THEME_CHANGE_EVENT, (event) => {
      changes.push((event as CustomEvent<string>).detail);
    });

    media.emit(true);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(changes).toEqual(['dark']);
    await vi.waitFor(() =>
      expect(document.documentElement).not.toHaveAttribute(THEME_SWITCHING_ATTRIBUTE),
    );

    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    media.emit(false);
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(changes).toEqual(['dark']);
  });
});
