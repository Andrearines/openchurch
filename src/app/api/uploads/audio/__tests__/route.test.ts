// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import { executableBytes, mp3Bytes } from '@/features/sermons/__tests__/fixtures';
import { sedeAdmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: 'sede-1' as string | null,
  put: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope:
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    put = state.put;
  },
}));

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { POST } from '../route';

function request(file: File): Request {
  const form = new FormData();
  form.set('audio', file);
  return { formData: async () => form } as unknown as Request;
}

describe('POST /api/uploads/audio', () => {
  beforeEach(() => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.put.mockClear();
    state.put.mockResolvedValue(undefined);
    vi.mocked(getCurrentUser).mockImplementation(async () => state.user);
  });

  it('guarda un MP3 válido en sermons/ y devuelve clave, MIME y tamaño', async () => {
    const response = await POST(request(new File([mp3Bytes()], 'predica.mp3', { type: 'audio/mpeg' })));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ mime: 'audio/mpeg', size: 32 });
    expect(state.put).toHaveBeenCalledWith(
      expect.stringMatching(/^sermons\/[A-Za-z0-9._-]+\.mp3$/),
      expect.any(Uint8Array),
      'audio/mpeg',
    );
  });

  it('rechaza sin permiso o con ámbito global manipulado', async () => {
    state.scope = null;
    const response = await POST(request(new File([mp3Bytes()], 'predica.mp3', { type: 'audio/mpeg' })));

    expect(response.status).toBe(403);
    expect(state.put).not.toHaveBeenCalled();
  });

  it('rechaza ejecutables renombrados sin escribir', async () => {
    const response = await POST(
      request(new File([executableBytes()], 'virus.mp3', { type: 'audio/mpeg' })),
    );

    expect(response.status).toBe(400);
    expect(state.put).not.toHaveBeenCalled();
  });

  it('acepta audios mayores a 100 MB sin límite de tamaño', async () => {
    const file = new File([mp3Bytes()], 'grande.mp3', { type: 'audio/mpeg' });
    const hugeSize = 200 * 1024 * 1024;
    Object.defineProperty(file, 'size', { value: hugeSize });

    const response = await POST(request(file));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ mime: 'audio/mpeg', size: hugeSize });
    expect(state.put).toHaveBeenCalled();
  });
});
