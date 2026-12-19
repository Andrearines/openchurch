import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyTheme,
  currentTheme,
  DEFAULT_THEME,
  readStoredTheme,
  resolveInitialTheme,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  THEME_SWITCHING_ATTRIBUTE,
} from '../theme';

beforeEach(() => {
  localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute(THEME_SWITCHING_ATTRIBUTE);
  root.style.colorScheme = '';
});

describe('resolución y persistencia del tema', () => {
  it('el tema inicial es oscuro cuando no hay elección guardada', () => {
    expect(DEFAULT_THEME).toBe('dark');
    expect(readStoredTheme()).toBeNull();
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('una elección explícita clara u oscura prevalece y se lee de forma segura', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(resolveInitialTheme()).toBe('light');

    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(resolveInitialTheme()).toBe('dark');

    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    expect(readStoredTheme()).toBeNull();
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('applyTheme fija atributo, color-scheme, persistencia y avisa a las islas', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.style.colorScheme = 'dark';
    const changes: string[] = [];
    window.addEventListener(THEME_CHANGE_EVENT, (event) => {
      changes.push((event as CustomEvent<string>).detail);
    });

    applyTheme('light');

    expect(currentTheme()).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement).toHaveAttribute(THEME_SWITCHING_ATTRIBUTE);
    expect(changes).toEqual(['light']);
  });
});
