import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock('next/navigation', () => navigation);

import RootError from './error';

describe('RootError (src/app/error.tsx)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra ErrorScreen dentro de un main propio con salida a /web y digest saneado', () => {
    const error = Object.assign(new Error('mensaje-privado SELECT password'), {
      digest: 'root_digest-1',
    });

    render(<RootError error={error} retry={vi.fn()} />);

    expect(screen.getByRole('main')).toBeVisible();
    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'No pudimos cargar esta página',
    );
    expect(screen.getByText('root_digest-1')).toBeVisible();
    expect(screen.getByRole('link', { name: /Ir al sitio público/ })).toHaveAttribute(
      'href',
      '/web',
    );
    expect(document.body.textContent).not.toContain('mensaje-privado');
    expect(document.body.textContent).not.toContain('SELECT');
    expect(document.body.textContent).not.toContain('password');
    expect(screen.queryByText('Detalle técnico')).toBeNull();
    expect(document.querySelector('[data-testid="toast-viewport"]')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('Reintentar invoca retry() sin reset ni toaster', () => {
    const retry = vi.fn();
    render(<RootError error={null} retry={retry} />);

    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));

    expect(retry).toHaveBeenCalledTimes(1);
    expect(retry).toHaveBeenCalledWith();
    expect(navigation.notFound).not.toHaveBeenCalled();
    expect(navigation.redirect).not.toHaveBeenCalled();

    const source = readFileSync('src/app/error.tsx', 'utf8');
    expect(source).toContain("'use client'");
    expect(source).toContain('retry');
    expect(source).not.toMatch(/\breset\b/);
    expect(source).not.toContain('next/navigation');
    expect(source).not.toContain('toaster');
    expect(source).not.toContain('useToast');
  });

  it('no captura notFound()/redirect() ni redirige por su cuenta', () => {
    const redirectError = Object.assign(new Error('NEXT_REDIRECT'), {
      digest: 'NEXT_REDIRECT;replace;/admin/panel;303;',
    });

    render(<RootError error={redirectError} retry={vi.fn()} />);

    expect(navigation.redirect).not.toHaveBeenCalled();
    expect(navigation.notFound).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Reintentar/ })).toBeVisible();
    expect(screen.queryByText(/NEXT_REDIRECT/)).toBeNull();
  });
});
