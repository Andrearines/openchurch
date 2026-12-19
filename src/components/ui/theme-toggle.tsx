'use client';

import { useCallback, useEffect, useState } from 'react';
import { IconButton } from './icon-button';
import { applyTheme, currentTheme, THEME_CHANGE_EVENT, type Theme } from './theme';

function labelFor(theme: Theme): string {
  return theme === 'dark'
    ? 'Tema oscuro activo. Cambiar a tema claro'
    : 'Tema claro activo. Cambiar a tema oscuro';
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>('light');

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
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a7 7 0 0 0 10.7 10.7Z" />
        </svg>
      )}
    </IconButton>
  );
}
