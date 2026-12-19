import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { ByteRange, FileStorageRepository, StoredObject } from '../domain/file-storage-repository';

export interface RustfsConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

export function rustfsConfigFromEnv(): RustfsConfig {
  return {
    endpoint: process.env.RUSTFS_ENDPOINT ?? 'http://rustfs:9000',
    bucket: process.env.RUSTFS_BUCKET ?? 'openchurch',
    accessKeyId: process.env.RUSTFS_ACCESS_KEY_ID ?? 'rustfsadmin',
    secretAccessKey: process.env.RUSTFS_SECRET_ACCESS_KEY ?? 'rustfsadmin',
    region: process.env.RUSTFS_REGION ?? 'us-east-1',
  };
}

function isBucketAlreadyPresent(error: unknown): boolean {
  const name = error instanceof Error ? error.name : '';
  return name === 'BucketAlreadyOwnedByYou' || name === 'BucketAlreadyExists';
}

async function readBody(body: unknown): Promise<Uint8Array> {
  if (body === null || body === undefined) {
    throw new Error('RustFS devolvió un objeto sin contenido.');
  }
  if (typeof body === 'string') {
    return new TextEncoder().encode(body);
  }
  if (body instanceof Uint8Array) {
    return body;
  }
  if (body instanceof Blob) {
    return new Uint8Array(await body.arrayBuffer());
  }
  if (Symbol.asyncIterator in Object(body)) {
    const chunks: Uint8Array[] = [];
    for await (const chunk of body as AsyncIterable<Uint8Array | string>) {
      chunks.push(typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk);
    }
    let total = 0;
    for (const chunk of chunks) total += chunk.length;
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    return merged;
  }
  throw new Error('No se pudo leer la respuesta de RustFS.');
}

export class RustfsFileStorageRepository implements FileStorageRepository {
  private readonly client: S3Client;
  private readonly bucket: string;
  private bucketReady: Promise<void> | null = null;

  constructor(config: RustfsConfig = rustfsConfigFromEnv()) {
    this.bucket = config.bucket;
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  private ensureBucket(): Promise<void> {
    if (this.bucketReady === null) {
      this.bucketReady = this.client
        .send(new CreateBucketCommand({ Bucket: this.bucket }))
        .then(() => undefined)
        .catch((error: unknown) => {
          if (!isBucketAlreadyPresent(error)) throw error;
        });
    }
    return this.bucketReady;
  }

  async put(key: string, body: Uint8Array, contentType: string): Promise<void> {
    await this.ensureBucket();
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async get(key: string, range?: ByteRange): Promise<StoredObject> {
    await this.ensureBucket();
    const result = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ...(range ? { Range: `bytes=${range.start}-${range.end ?? ''}` } : {}),
      }),
    );
    const body = await readBody(result.Body);
    return {
      body,
      contentType: result.ContentType ?? null,
      contentLength: result.ContentLength ?? body.length,
      contentRange: result.ContentRange ?? null,
      status: range ? 206 : 200,
    };
  }

  async delete(key: string): Promise<void> {
    await this.ensureBucket();
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}
