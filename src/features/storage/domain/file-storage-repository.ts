export interface ByteRange {
  start: number;
  end?: number;
}

export interface StoredObject {
  body: Uint8Array;
  contentType: string | null;
  contentLength: number;
  contentRange: string | null;
  status: number;
}

export interface FileStorageRepository {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string, range?: ByteRange): Promise<StoredObject>;
  delete(key: string): Promise<void>;
}

/** Interpreta únicamente `bytes=inicio-fin` y `bytes=inicio-`; el resto se sirve completo. */
export function parseRange(header: string | null): ByteRange | null {
  if (!header) return null;
  const match = /^bytes=(\d+)-(\d*)$/.exec(header.trim());
  if (!match) return null;

  const start = Number(match[1]);
  const end = match[2] === '' ? undefined : Number(match[2]);
  if (end !== undefined && end < start) return null;
  return { start, ...(end !== undefined ? { end } : {}) };
}
