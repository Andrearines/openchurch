import type { PublicSermonRepository, PublishedSermon } from '../data/public-sermon-repository';
import type { SermonRepository } from '../data/sermon-repository';
import type { Sermon, SermonAudioRef } from '../domain/sermon';

export const NOW = new Date('2026-12-18T12:00:00.000Z');

export function makeSermon(overrides: Partial<Sermon> = {}): Sermon {
  return {
    id: 'sermon-1',
    slug: 'predica-uno',
    title: 'Prédica uno',
    summary: 'Un resumen',
    body: 'Primer párrafo.\n\nSegundo párrafo.',
    audioKey: 'sermons/audio.mp3',
    audioMime: 'audio/mpeg',
    audioSizeBytes: 1024,
    coverKey: null,
    coverMime: null,
    coverSize: null,
    sedeId: 'sede-1',
    authorId: 'user-1',
    preachedAt: NOW,
    passage: 'Juan 3:16',
    speaker: 'Ana Pérez',
    status: 'draft',
    publishedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

export function makeRepository(initial: Sermon[] = []) {
  const rows: Sermon[] = initial.map((row) => ({ ...row }));
  const repository: SermonRepository = {
    list: async (scope) => rows.filter((row) => row.sedeId === scope).map((row) => ({ ...row })),
    findById: async (id, scope) => rows.find((row) => row.id === id && row.sedeId === scope) ?? null,
    findBySlug: async (slug, scope) =>
      rows.find((row) => row.slug === slug && row.sedeId === scope) ?? null,
    create: async (data) => {
      const row: Sermon = {
        ...data,
        id: `sermon-${rows.length + 1}`,
        status: 'draft',
        publishedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      };
      rows.push(row);
      return { ...row };
    },
    update: async (id, data, scope) => {
      const index = rows.findIndex((row) => row.id === id && row.sedeId === scope);
      if (index < 0) return null;
      rows[index] = { ...rows[index], ...data };
      return { ...rows[index] };
    },
    publish: async (id, scope, publishedAt) => {
      const index = rows.findIndex(
        (row) => row.id === id && row.sedeId === scope && row.status === 'draft',
      );
      if (index < 0) return null;
      rows[index] = { ...rows[index], status: 'published', publishedAt };
      return { ...rows[index] };
    },
    delete: async (id, scope) => {
      const index = rows.findIndex((row) => row.id === id && row.sedeId === scope);
      if (index < 0) return null;
      const [removed] = rows.splice(index, 1);
      return { ...removed };
    },
  };
  return { rows, repository };
}

export function makePublishedSermon(overrides: Partial<PublishedSermon> = {}): PublishedSermon {
  return {
    ...makeSermon({
      status: 'published',
      publishedAt: NOW,
      title: 'Prédica publicada',
      slug: 'predica-publicada',
    }),
    ...overrides,
  };
}

export function makePublicRepository(sermons: PublishedSermon[] = []) {
  const repository: PublicSermonRepository = {
    listPublished: async (scope) => sermons.filter((sermon) => sermon.sedeId === scope),
    findPublishedBySlug: async (slug, scope) =>
      sermons.find((sermon) => sermon.slug === slug && sermon.sedeId === scope) ?? null,
  };
  return repository;
}

export const audioRef: SermonAudioRef = {
  key: 'sermons/audio.mp3',
  mime: 'audio/mpeg',
  size: 1024,
};

export const sermonInput = {
  title: 'Nueva prédica',
  slug: 'Nueva Prédica!',
  summary: 'Resumen de la prédica',
  body: 'Un párrafo.\n\nOtro párrafo.',
  passage: 'Juan 3:16',
  speaker: 'Ana Pérez',
  preachedAt: '2026-12-18',
};

export function executableBytes(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(4));
  bytes.set([0x4d, 0x5a, 0x90, 0]);
  return bytes;
}

export function mp3Bytes(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(32));
  bytes.set([73, 68, 51], 0);
  return bytes;
}

export function wavBytes(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(32));
  bytes.set([82, 73, 70, 70], 0);
  bytes.set([87, 65, 86, 69], 8);
  return bytes;
}

export function m4aBytes(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(32));
  bytes.set([102, 116, 121, 112], 4);
  return bytes;
}

export function webmBytes(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(32));
  bytes.set([26, 69, 223, 163], 0);
  return bytes;
}
