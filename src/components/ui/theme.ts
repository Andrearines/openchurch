export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'openchurch-theme';
export const THEME_CHANGE_EVENT = 'openchurch-theme-change';
export const THEME_SWITCHING_ATTRIBUTE = 'data-theme-switching';

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

export function readStoredTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Sin almacenamiento local el tema sigue aplicado durante esta sesión.
  }
}

export function resolveSystemTheme(): Theme {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function currentTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.setAttribute(THEME_SWITCHING_ATTRIBUTE, '');
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
  storeTheme(theme);

  // La guardia cubre el cambio de estilo y se retira en el siguiente tick, sin esperar animaciones.
  setTimeout(() => root.removeAttribute(THEME_SWITCHING_ATTRIBUTE), 0);
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: theme }));
}
