import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock('next/navigation', () => navigation);

import GlobalError from './global-error';

describe('GlobalError (src/app/global-error.tsx)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('es autónomo: html/body/head propios, tema oscuro, título, THEME_SCRIPT y CSS crítico D-059', () => {
    const html = renderToStaticMarkup(<GlobalError error={null} retry={vi.fn()} />);

    expect(html).toContain('<html lang="es" data-theme="dark"');
    expect(html).toContain('<head>');
    expect(html).toContain('<title>Error · OpenChurch</title>');
    expect(html).toContain("var initial = 'dark'");
    expect(html).toContain('--color-background: #1F2429');
    expect(html).toContain('--color-background: #EEF2F6');
    expect(html).toContain('min-height: 44px');
    expect(html).toContain('focus-visible');
    expect(html).toContain('prefers-reduced-motion: reduce');
    expect(html).toContain('<body');
    expect(html).toContain('No pudimos cargar OpenChurch');
    expect(html).toContain('href="/web"');
    expect(html).toContain('role="alert"');
    expect(html).not.toContain('toast-viewport');
    expect(html).not.toContain('MotionProvider');
    expect(html).not.toContain('ToastProvider');
    expect(html).not.toContain('Detalle técnico');

    const source = readFileSync('src/app/global-error.tsx', 'utf8');
    expect(source).toContain("'use client'");
    expect(source).toContain('suppressHydrationWarning');
    expect(source).toContain("import './globals.css'");
    expect(source).toContain('THEME_SCRIPT');
    expect(source).toContain('<html lang="es" data-theme="dark"');
    expect(source).toContain('<body');
    expect(source).not.toContain('next/font');
    expect(source).not.toContain('next/link');
    expect(source).not.toContain('MotionProvider');
    expect(source).not.toContain('ToastProvider');
    expect(source).not.toContain('prisma');
    expect(source).not.toMatch(/\breset\b/);
    expect(source).not.toContain('next/navigation');
  });

  it('sanea el digest y nunca muestra message, stack, SQL ni credenciales', () => {
    const error = Object.assign(
      new Error('FATAL: SQL SELECT token=sk-live-secret password=hunter2'),
      {
        digest: 'global_ABC-123',
        stack: 'en secret-handler.ts:99',
      },
    );

    const html = renderToStaticMarkup(<GlobalError error={error} retry={vi.fn()} />);

    expect(html).toContain('global_ABC-123');
    for (const secret of [
      'FATAL',
      'SELECT',
      'sk-live-secret',
      'hunter2',
      'secret-handler',
      error.message,
      error.stack,
    ]) {
      expect(html).not.toContain(secret);
    }
  });

  it('no pinta digests inválidos ni errores no-Error', () => {
    const invalid = renderToStaticMarkup(
      <GlobalError error={{ digest: 'no válido <x>' }} retry={vi.fn()} />,
    );
    expect(invalid).not.toContain('no válido');
    expect(invalid).not.toContain('<x>');

    const plain = renderToStaticMarkup(<GlobalError error="fallo" retry={vi.fn()} />);
    expect(plain).toContain('No pudimos cargar OpenChurch');
  });

  it('Reintentar invoca retry() y la salida es un enlace nativo <a>', () => {
    const retry = vi.fn();
    render(<GlobalError error={null} retry={retry} />);

    const button = screen.getByRole('button', { name: /Reintentar/ });
    expect(button).toBeVisible();
    fireEvent.click(button);

    expect(retry).toHaveBeenCalledTimes(1);
    expect(retry).toHaveBeenCalledWith();

    const link = screen.getByRole('link', { name: /Ir al sitio público/ });
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/web');
    expect(navigation.notFound).not.toHaveBeenCalled();
    expect(navigation.redirect).not.toHaveBeenCalled();
  });
});
