import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_THEME,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  THEME_SWITCHING_ATTRIBUTE,
} from '@/components/ui/theme';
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
    listeners,
  };
}

function runScript() {
  new Function(THEME_SCRIPT)();
}

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute(THEME_SWITCHING_ATTRIBUTE);
  root.style.colorScheme = '';
});

describe('script de tema oscuro inicial', () => {
  it('es estático y se inyecta antes del contenido', () => {
    expect(THEME_SCRIPT).not.toContain('${');
    expect(THEME_SCRIPT).toContain(`'${THEME_STORAGE_KEY}'`);
    expect(THEME_SCRIPT).toContain(`'${DEFAULT_THEME}'`);
    expect(THEME_SCRIPT).not.toMatch(/fetch|document\.cookie|XMLHttpRequest/);

    const { container } = render(<ThemeScript />);
    const script = container.querySelector('script');
    expect(script?.innerHTML).toBe(THEME_SCRIPT);
  });

  it('sin preferencia guardada abre en oscuro antes del primer frame', () => {
    stubMedia(false);

    runScript();

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement).not.toHaveAttribute(THEME_SWITCHING_ATTRIBUTE);
  });

  it('no consulta ni sigue la preferencia del sistema', () => {
    const media = stubMedia(false);
    const changes: string[] = [];
    window.addEventListener(THEME_CHANGE_EVENT, (event) => {
      changes.push((event as CustomEvent<string>).detail);
    });

    runScript();
    media.emit(true);
    media.emit(false);

    expect(media.listeners.size).toBe(0);
    expect(THEME_SCRIPT).not.toContain('prefers-color-scheme');
    expect(THEME_SCRIPT).not.toContain('matchMedia');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(changes).toEqual([]);
  });

  it('la preferencia explícita gana y persiste al recargar', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    stubMedia(true);
    runScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(document.documentElement.style.colorScheme).toBe('light');

    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    stubMedia(false);
    runScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('ignora un valor guardado inválido y cae en oscuro', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    stubMedia(false);

    runScript();

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('sigue abriendo en oscuro si localStorage lanza un error', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage bloqueado');
    });

    runScript();

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    vi.restoreAllMocks();
  });
});
