import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    async get(key: string) {
      if (!['logos/a.png', 'posts/a.png', 'sermons/a.mp3', 'events/a.png', 'projects/a.png', 'site/a.png'].includes(key)) {
        throw new Error('Objeto no encontrado');
      }
      return {
        body: new Uint8Array([1]),
        contentType: 'application/octet-stream',
        contentLength: 1,
        contentRange: null,
        status: 200,
      };
    }
  },
}));

import { GET } from './route';

function context(key: string[]) {
  return { params: Promise.resolve({ key }) };
}

describe('SAFE_KEY de /api/assets', () => {
  it.each([
    ['logos', 'a.png'],
    ['posts', 'a.png'],
    ['sermons', 'a.mp3'],
    ['events', 'a.png'],
    ['projects', 'a.png'],
    ['site', 'a.png'],
  ])('sirve objetos bajo %s/', async (prefix, file) => {
    const response = await GET(
      new Request(`http://localhost/api/assets/${prefix}/${file}`),
      context([prefix, file]),
    );
    expect(response.status).toBe(200);
  });

  it.each([
    ['secret.txt'],
    ['..', 'secret.txt'],
    ['logos', '..', 'secret.txt'],
    ['site', '..', 'secret.txt'],
    ['site'],
  ])('rechaza claves no permitidas', async (...key) => {
    const response = await GET(
      new Request('http://localhost/api/assets/secret'),
      context(key),
    );
    expect(response.status).toBe(404);
  });
});
