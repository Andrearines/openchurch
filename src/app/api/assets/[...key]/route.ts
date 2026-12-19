import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { parseRange } from '@/features/storage/domain/file-storage-repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SAFE_KEY = /^(logos|posts|sermons|events|projects|site)\/[A-Za-z0-9._-]+$/;

export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const objectKey = key.join('/');
  if (!SAFE_KEY.test(objectKey)) {
    return new Response('Recurso no encontrado', { status: 404 });
  }

  const storage = new RustfsFileStorageRepository(rustfsConfigFromEnv());
  try {
    const object = await storage.get(objectKey, parseRange(request.headers.get('range')) ?? undefined);
    const headers = new Headers({
      'Content-Type': object.contentType ?? 'application/octet-stream',
      'Content-Length': String(object.body.length),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    });
    if (object.contentRange) headers.set('Content-Range', object.contentRange);

    const buffer = new ArrayBuffer(object.body.length);
    new Uint8Array(buffer).set(object.body);
    return new Response(buffer, { status: object.status, headers });
  } catch {
    return new Response('No se encontró el archivo', { status: 404 });
  }
}
