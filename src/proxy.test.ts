import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/config/install-state', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/config/install-state')>();
  return { ...actual, isInstalled: vi.fn() };
});

import { isInstalled } from '@/lib/config/install-state';
import { proxy } from './proxy';

const mockedIsInstalled = vi.mocked(isInstalled);

describe('proxy de instalación', () => {
  beforeEach(() => {
    mockedIsInstalled.mockReset();
  });

  it('redirige /admin/panel a /setup cuando no está instalado', async () => {
    mockedIsInstalled.mockResolvedValue(false);

    const response = await proxy(new NextRequest('http://localhost/admin/panel'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost/setup');
  });

  it('redirige /setup a /admin/panel cuando ya está instalado', async () => {
    mockedIsInstalled.mockResolvedValue(true);

    const response = await proxy(new NextRequest('http://localhost/setup'));

    expect(response.headers.get('location')).toBe('http://localhost/admin/panel');
  });

  it('redirige / a /web cuando ya está instalado', async () => {
    mockedIsInstalled.mockResolvedValue(true);

    const response = await proxy(new NextRequest('http://localhost/'));

    expect(response.headers.get('location')).toBe('http://localhost/web');
  });

  it('permite /setup si PostgreSQL todavía no responde', async () => {
    mockedIsInstalled.mockRejectedValue(new Error('BD no disponible'));

    const response = await proxy(new NextRequest('http://localhost/setup'));

    expect(response.status).toBe(200);
  });
});
