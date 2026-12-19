import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import RootLayout from './layout';

vi.mock('next/font/google', () => ({
  Fraunces: () => ({ variable: '--font-fraunces' }),
  DM_Sans: () => ({ variable: '--font-dm-sans' }),
}));

describe('RootLayout', () => {
  it('inyecta el script de tema en head antes del contenido', () => {
    const html = renderToStaticMarkup(RootLayout({ children: <p>Contenido real</p> }));

    expect(html).toContain('<html lang="es"');
    expect(html).toContain('openchurch-theme');
    expect(html).toContain("var initial = 'dark'");
    expect(html).not.toContain('prefers-color-scheme');
    expect(readFileSync('src/app/layout.tsx', 'utf8')).toContain('suppressHydrationWarning');
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('Contenido real'));
    expect(html).toContain('Contenido real');
  });

  it('compone el provider de movimiento y la región viva del toaster', () => {
    const html = renderToStaticMarkup(RootLayout({ children: <p>Contenido real</p> }));

    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('data-testid="toast-viewport"');
    expect(html).toContain('pointer-events-none');
    expect(html).not.toContain('next-themes');
    expect(html).not.toContain('framer-motion');
  });
});
