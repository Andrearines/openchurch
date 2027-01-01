import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock('next/navigation', () => navigation);

import AdminError from './error';

describe('AdminError (src/app/(admin)/admin/error.tsx)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('conserva el layout admin sin duplicar AppShell y ofrece salida a /admin/panel', () => {
    const error = Object.assign(new Error('secreto admin SQL'), { digest: 'admin_digest-1' });

    const { container } = render(<AdminError error={error} retry={vi.fn()} />);

    expect(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'No pudimos mostrar esta sección del panel',
    );
    expect(screen.getByText('admin_digest-1')).toBeVisible();
    expect(screen.getByRole('link', { name: /Volver al panel/ })).toHaveAttribute(
      'href',
      '/admin/panel',
    );
    expect(
      screen.getByText(
        'Si estabas guardando, comprueba el registro antes de volver a enviarlo.',
      ),
    ).toBeVisible();
    const summary = screen.getByText('Detalle técnico');
    expect(summary.closest('details')).not.toBeNull();
    fireEvent.click(summary);
    expect(summary).toBeVisible();
    expect(screen.getByText('secreto admin SQL')).toBeVisible();
    expect(document.body.textContent).not.toMatch(/se guardó|se deshizo/i);
    expect(container.querySelector('main')).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(document.querySelector('[data-testid="toast-viewport"]')).toBeNull();
  });

  it('Reintentar invoca retry() y no reset ni notFound()/redirect()', () => {
    const retry = vi.fn();
    render(<AdminError error={null} retry={retry} />);

    fireEvent.click(screen.getByRole('button', { name: /Reintentar/ }));

    expect(retry).toHaveBeenCalledTimes(1);
    expect(navigation.notFound).not.toHaveBeenCalled();
    expect(navigation.redirect).not.toHaveBeenCalled();

    const source = readFileSync('src/app/(admin)/admin/error.tsx', 'utf8');
    expect(source).toContain("'use client'");
    expect(source).toContain('retry');
    expect(source).not.toMatch(/\breset\b/);
    expect(source).not.toContain('next/navigation');
    expect(source).not.toContain('AppShell');
    expect(source).not.toContain('useToast');
  });

  it('tolera errores no-Error y getters que lanzan sin capturar la navegación', () => {
    const error = Object.defineProperty({}, 'digest', {
      get() {
        throw new Error('boom');
      },
    });

    render(<AdminError error={error} retry={vi.fn()} />);

    expect(screen.getByRole('alert')).toBeVisible();
    expect(navigation.notFound).not.toHaveBeenCalled();
    expect(navigation.redirect).not.toHaveBeenCalled();
  });
});
