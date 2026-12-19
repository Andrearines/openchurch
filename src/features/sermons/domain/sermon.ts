import { slugify } from '@/features/setup/domain/install-input';

export type SermonStatus = 'draft' | 'published';

export interface Sermon {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  audioKey: string;
  audioMime: string;
  audioSizeBytes: number;
  coverKey: string | null;
  coverMime: string | null;
  coverSize: number | null;
  sedeId: string | null;
  authorId: string;
  preachedAt: Date;
  passage: string;
  speaker: string;
  status: SermonStatus;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SermonAudioRef {
  key: string;
  mime: string;
  size: number;
}

export interface SermonInput {
  title: string;
  slug: string;
  summary: string;
  body: string;
  passage: string;
  speaker: string;
  preachedAt: string;
}

export function sermonParagraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

export function sermonAudioUrl(sermon: Pick<Sermon, 'audioKey'>): string {
  return `/api/assets/${sermon.audioKey}`;
}

export function sermonCoverUrl(sermon: Pick<Sermon, 'coverKey'>): string | null {
  return sermon.coverKey ? `/api/assets/${sermon.coverKey}` : null;
}

export function validateSermonInput(
  input: SermonInput,
): { fields: Omit<SermonInput, 'preachedAt'> & { preachedAt: Date } } | { error: string } {
  const fields = {
    title: input.title.trim(),
    slug: slugify(input.slug || input.title).toLowerCase(),
    summary: input.summary.trim(),
    body: input.body.trim(),
    passage: input.passage.trim(),
    speaker: input.speaker.trim(),
    preachedAt: new Date(input.preachedAt),
  };

  if (!fields.title) return { error: 'Escribe el título de la prédica.' };
  if (!fields.slug) return { error: 'El identificador no es válido.' };
  if (!fields.body) return { error: 'Escribe el texto de la prédica.' };
  if (!fields.speaker) return { error: 'Escribe el nombre del predicador.' };
  if (Number.isNaN(fields.preachedAt.getTime())) {
    return { error: 'Elige una fecha válida.' };
  }

  return { fields };
}
