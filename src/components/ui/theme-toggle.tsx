'use client';

import { Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { IconButton } from './icon-button';
import { applyTheme, currentTheme, DEFAULT_THEME, THEME_CHANGE_EVENT, type Theme } from './theme';

function labelFor(theme: Theme): string {
  return theme === 'dark'
    ? 'Tema oscuro activo. Cambiar a tema claro'
    : 'Tema claro activo. Cambiar a tema oscuro';
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);

  useEffect(() => {
    const sync = (event: Event) => {
      const detail = (event as CustomEvent<Theme>).detail;
      setTheme(detail === 'light' || detail === 'dark' ? detail : currentTheme());
    };
    const syncFromDocument = () => setTheme(currentTheme());

    syncFromDocument();
    window.addEventListener(THEME_CHANGE_EVENT, sync);
    window.addEventListener('storage', syncFromDocument);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, sync);
      window.removeEventListener('storage', syncFromDocument);
    };
  }, []);

  const toggle = useCallback(() => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  }, []);

  return (
    <IconButton
      label={labelFor(theme)}
      aria-pressed={theme === 'dark'}
      onClick={toggle}
      className={className}
    >
      {theme === 'dark' ? (
        <Sun size={20} strokeWidth={1.6} />
      ) : (
        <Moon size={20} strokeWidth={1.6} />
      )}
    </IconButton>
  );
}
