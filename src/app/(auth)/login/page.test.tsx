import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';

const state = vi.hoisted(() => ({
  token: undefined as string | undefined,
  current: null as null | { id: string },
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === SESSION_COOKIE_NAME && state.token ? { name, value: state.token } : undefined,
  })),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.current),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('REDIRECT_PANEL');
  }),
}));
vi.mock('@/features/auth/presentation/login-form', () => ({
  LoginForm: () => <div>Formulario de acceso</div>,
}));

import { redirect } from 'next/navigation';
import LoginPage from './page';

describe('LoginPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.token = undefined;
    state.current = null;
  });

  it('muestra el formulario cuando no hay sesión', async () => {
    render(await LoginPage());
    expect(screen.getByText('Formulario de acceso')).toBeVisible();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('lleva al panel sin bucle si ya hay sesión activa', async () => {
    state.token = 'token-valido';
    state.current = { id: 'user-1' };

    await expect(LoginPage()).rejects.toThrow('REDIRECT_PANEL');
    expect(redirect).toHaveBeenCalledWith('/admin/panel');
  });
});
