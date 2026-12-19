import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { FileStorageRepository } from '@/features/storage/domain/file-storage-repository';
import { logoExtension, validateLogo, type LogoFile } from '@/features/setup/domain/logo';
import { randomUUID } from 'node:crypto';
import type { SermonRepository, SermonWriteData } from '../data/sermon-repository';
import {
  validateSermonInput,
  type Sermon,
  type SermonAudioRef,
  type SermonInput,
} from '../domain/sermon';
import { MAX_AUDIO_BYTES } from '../domain/audio';

export type SermonResult =
  | { status: 'ok'; sermon: Sermon }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface SermonDependencies {
  sermons: SermonRepository;
  storage: FileStorageRepository;
}

export interface UploadedCover {
  key: string;
  mime: string;
  size: number;
}

const AUDIO_KEY = /^sermons\/[A-Za-z0-9._-]+$/;
const AUDIO_MIMES = ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/webm'];

export function isValidAudioRef(ref: SermonAudioRef): boolean {
  return (
    AUDIO_KEY.test(ref.key) &&
    AUDIO_MIMES.includes(ref.mime) &&
    ref.size > 0 &&
    ref.size <= MAX_AUDIO_BYTES
  );
}

export async function uploadSermonCover(
  cover: LogoFile | null,
  storage: FileStorageRepository,
): Promise<UploadedCover | null> {
  if (!cover) return null;
  const uploaded = {
    key: `logos/${randomUUID()}.${logoExtension(cover.mime)}`,
    mime: cover.mime,
    size: cover.size,
  };
  await storage.put(uploaded.key, cover.bytes, cover.mime);
  return uploaded;
}

export async function createSermon(
  user: SessionUser | null,
  scope: string | null,
  input: SermonInput,
  audio: SermonAudioRef,
  cover: LogoFile | null,
  dependencies: SermonDependencies,
): Promise<SermonResult> {
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para escribir en este ámbito.' };
  }

  const parsed = validateSermonInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };
  if (!isValidAudioRef(audio)) {
    return { status: 'invalid', error: 'Sube un audio válido antes de guardar.' };
  }
  const coverError = validateLogo(cover);
  if (coverError) return { status: 'invalid', error: coverError };

  if (await dependencies.sermons.findBySlug(parsed.fields.slug, scope)) {
    return { status: 'invalid', error: 'Ya existe una prédica con ese identificador en este ámbito.' };
  }

  const uploaded = await uploadSermonCover(cover, dependencies.storage);
  const data: SermonWriteData = {
    ...parsed.fields,
    audioKey: audio.key,
    audioMime: audio.mime,
    audioSizeBytes: audio.size,
    coverKey: uploaded?.key ?? null,
    coverMime: uploaded?.mime ?? null,
    coverSize: uploaded?.size ?? null,
    sedeId: scope,
    authorId: user!.id,
  };

  try {
    return { status: 'ok', sermon: await dependencies.sermons.create(data) };
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    await dependencies.storage.delete(audio.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar la prédica. Inténtalo de nuevo.' };
  }
}
