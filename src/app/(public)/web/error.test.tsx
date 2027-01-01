import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock('next/navigation', () => navigation);

import PublicError from './error';

describe('PublicError (src/app/(public)/web/error.tsx)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('conserva el layout público sin duplicar main y ofrece salida a /web', () => {
    const error = Object.assign(new Error('secreto público FormData token'), {
      digest: 'public_digest-2',
    });

    const { container } = render(<PublicError error={error} retry={vi.fn()} />);

    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'No pudimos mostrar esta página',
    );
    expect(screen.getByText('public_digest-2')).toBeVisible();
    expect(screen.getByRole('link', { name: /Volver al inicio/ })).toHaveAttribute('href', '/web');
    expect(document.body.textContent).not.toContain('secreto público');
    expect(document.body.textContent).not.toContain('FormData');
    expect(container.querySelector('main')).toBeNull();
    expect(screen.queryByText('Detalle técnico')).toBeNull();
    expect(document.querySelector('[data-testid="toast-viewport"]')).toBeNull();
  });

  it('Reintentar invoca retry() sin reset ni toaster', () => {
    const retry = vi.fn();
    render(<PublicError error={null} retry={retry} />);

    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));

    expect(retry).toHaveBeenCalledTimes(1);
    expect(navigation.notFound).not.toHaveBeenCalled();
    expect(navigation.redirect).not.toHaveBeenCalled();

    const source = readFileSync('src/app/(public)/web/error.tsx', 'utf8');
    expect(source).toContain("'use client'");
    expect(source).toContain('retry');
    expect(source).not.toMatch(/\breset\b/);
    expect(source).not.toContain('next/navigation');
    expect(source).not.toContain('toaster');
    expect(source).not.toContain('useToast');
  });

  it('no captura notFound()/redirect() con un digest de navegación', () => {
    const notFoundError = Object.assign(new Error('NEXT_NOT_FOUND'), {
      digest: 'NEXT_NOT_FOUND',
    });
    const redirectError = Object.assign(new Error('NEXT_REDIRECT'), {
      digest: 'NEXT_REDIRECT;replace;/web;303;',
    });

    const { rerender } = render(<PublicError error={notFoundError} retry={vi.fn()} />);
    expect(navigation.notFound).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Reintentar/ })).toBeVisible();

    rerender(<PublicError error={redirectError} retry={vi.fn()} />);
    expect(navigation.redirect).not.toHaveBeenCalled();
    expect(screen.queryByText(/NEXT_REDIRECT/)).toBeNull();
  });
});
