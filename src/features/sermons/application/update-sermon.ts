import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { LogoFile } from '@/features/setup/domain/logo';
import {
  isValidAudioRef,
  uploadSermonCover,
  type SermonDependencies,
  type SermonResult,
} from './create-sermon';
import { validateSermonInput, type SermonAudioRef, type SermonInput } from '../domain/sermon';

export async function updateSermon(
  user: SessionUser | null,
  scope: string | null,
  sermonId: string,
  input: SermonInput,
  audio: SermonAudioRef,
  cover: LogoFile | null,
  dependencies: SermonDependencies,
): Promise<SermonResult> {
  if (!AuthorizationService.can(user, 'editSermons', scope)) {
    return { status: 'forbidden', error: 'No tienes permiso para escribir en este ámbito.' };
  }

  const current = await dependencies.sermons.findById(sermonId, scope);
  if (!current) return { status: 'notfound', error: 'No se encontró la prédica en este ámbito.' };

  const parsed = validateSermonInput(input);
  if ('error' in parsed) return { status: 'invalid', error: parsed.error };
  if (!isValidAudioRef(audio)) {
    return { status: 'invalid', error: 'Sube un audio válido antes de guardar.' };
  }

  const duplicate = await dependencies.sermons.findBySlug(parsed.fields.slug, scope);
  if (duplicate && duplicate.id !== sermonId) {
    return { status: 'invalid', error: 'Ya existe una prédica con ese identificador en este ámbito.' };
  }

  const uploaded = await uploadSermonCover(cover, dependencies.storage);
  const audioReplaced = audio.key !== current.audioKey;
  const data = {
    ...parsed.fields,
    audioKey: audio.key,
    audioMime: audio.mime,
    audioSizeBytes: audio.size,
    coverKey: uploaded?.key ?? current.coverKey,
    coverMime: uploaded?.mime ?? current.coverMime,
    coverSize: uploaded?.size ?? current.coverSize,
    sedeId: scope,
    authorId: current.authorId,
  };

  let updated;
  try {
    updated = await dependencies.sermons.update(sermonId, data, scope);
  } catch {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    if (audioReplaced) await dependencies.storage.delete(audio.key).catch(() => undefined);
    return { status: 'invalid', error: 'No se pudo guardar la prédica. Inténtalo de nuevo.' };
  }
  if (!updated) {
    if (uploaded) await dependencies.storage.delete(uploaded.key).catch(() => undefined);
    if (audioReplaced) await dependencies.storage.delete(audio.key).catch(() => undefined);
    return { status: 'notfound', error: 'No se encontró la prédica en este ámbito.' };
  }

  if (uploaded && current.coverKey && current.coverKey !== uploaded.key) {
    await dependencies.storage.delete(current.coverKey).catch(() => undefined);
  }
  if (audioReplaced) await dependencies.storage.delete(current.audioKey).catch(() => undefined);

  return { status: 'ok', sermon: updated };
}
