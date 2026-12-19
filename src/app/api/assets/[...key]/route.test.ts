import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    async get(key: string, range?: { start: number; end?: number }) {
      const objects: Record<string, { body: Uint8Array; contentType: string }> = {
        'logos/a.png': { body: new Uint8Array([1, 2, 3, 4, 5]), contentType: 'image/png' },
        'site/a.webp': { body: new Uint8Array([9, 8, 7]), contentType: 'image/webp' },
      };
      const object = objects[key];
      if (!object) throw new Error('Objeto no encontrado');
      const all = object.body;
      if (range) {
        const end = Math.min(range.end ?? all.length - 1, all.length - 1);
        const body = all.slice(range.start, end + 1);
        return {
          body,
          contentType: object.contentType,
          contentLength: body.length,
          contentRange: `bytes ${range.start}-${end}/${all.length}`,
          status: 206,
        };
      }
      return {
        body: all,
        contentType: object.contentType,
        contentLength: all.length,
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

describe('GET /api/assets/[...key]', () => {
  it('sirve el objeto completo con su tipo de contenido', async () => {
    const response = await GET(new Request('http://localhost/api/assets/logos/a.png'), context(['logos', 'a.png']));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 5]));
  });

  it('responde 206 con Content-Range cuando llega una cabecera Range', async () => {
    const request = new Request('http://localhost/api/assets/logos/a.png', {
      headers: { range: 'bytes=1-2' },
    });

    const response = await GET(request, context(['logos', 'a.png']));

    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe('bytes 1-2/5');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([2, 3]));
  });

  it('sirve una imagen de site/ con su MIME real', async () => {
    const response = await GET(
      new Request('http://localhost/api/assets/site/a.webp'),
      context(['site', 'a.webp']),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/webp');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([9, 8, 7]));
  });

  it('rechaza claves fuera del prefijo logos', async () => {
    const response = await GET(
      new Request('http://localhost/api/assets/secret.txt'),
      context(['secret.txt']),
    );
    expect(response.status).toBe(404);
  });
});
