import type { ByteRange, FileStorageRepository, StoredObject } from '../domain/file-storage-repository';

interface FakeObject {
  body: Uint8Array;
  contentType: string;
}

/** Doble de prueba del puerto de almacenamiento; no se usa en producción. */
export class FakeFileStorageRepository implements FileStorageRepository {
  readonly objects = new Map<string, FakeObject>();
  readonly deletedKeys: string[] = [];

  async put(key: string, body: Uint8Array, contentType: string): Promise<void> {
    this.objects.set(key, { body: new Uint8Array(body), contentType });
  }

  async get(key: string, range?: ByteRange): Promise<StoredObject> {
    const stored = this.objects.get(key);
    if (!stored) throw new Error(`Objeto no encontrado: ${key}`);

    if (range) {
      const end = Math.min(range.end ?? stored.body.length - 1, stored.body.length - 1);
      const slice = stored.body.slice(range.start, end + 1);
      return {
        body: slice,
        contentType: stored.contentType,
        contentLength: slice.length,
        contentRange: `bytes ${range.start}-${end}/${stored.body.length}`,
        status: 206,
      };
    }

    return {
      body: new Uint8Array(stored.body),
      contentType: stored.contentType,
      contentLength: stored.body.length,
      contentRange: null,
      status: 200,
    };
  }

  async delete(key: string): Promise<void> {
    this.deletedKeys.push(key);
    this.objects.delete(key);
  }
}
