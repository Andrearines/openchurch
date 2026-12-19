import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { MAX_AUDIO_BYTES, validateAudio } from '@/features/sermons/domain/audio';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const store = await cookies();
  const user = await getCurrentUser(store.get(SESSION_COOKIE_NAME)?.value);
  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);

  if (!user || !AuthorizationService.can(user, 'editSermons', scope)) {
    return Response.json({ error: 'No tienes permiso para subir audio.' }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: 'No se pudo leer el archivo.' }, { status: 400 });
  }

  const file = formData.get('audio');
  if (!(file instanceof File)) {
    return Response.json({ error: 'Selecciona un archivo de audio.' }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ error: 'El archivo de audio está vacío.' }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return Response.json({ error: 'El audio no puede superar 100 MB.' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateAudio({
    fileName: file.name,
    mime: file.type,
    size: file.size,
    bytes,
  });
  if ('error' in validation) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const key = `sermons/${randomUUID()}.${validation.ext}`;
  try {
    await new RustfsFileStorageRepository(rustfsConfigFromEnv()).put(key, bytes, validation.mime);
  } catch {
    return Response.json({ error: 'No se pudo guardar el audio.' }, { status: 500 });
  }

  return Response.json({ key, mime: validation.mime, size: validation.size });
}
