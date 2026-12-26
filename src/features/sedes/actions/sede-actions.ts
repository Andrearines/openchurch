'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import { SCOPE_COOKIE_NAME } from '@/features/shell/domain/active-scope';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import type { LogoFile } from '@/features/setup/domain/logo';
import { revalidateCmsLayouts } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { createSede, type SedeResult } from '../application/create-sede';
import { deleteSede, type DeleteSedeResult } from '../application/delete-sede';
import { updateSede } from '../application/update-sede';
import { PrismaSedeRepository } from '../data/sede-repository';

export interface SedeActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SEDE_STATE: SedeActionState = { error: null, success: null };

const SEDE_ERROR = 'No se pudo guardar la sede. Inténtalo de nuevo.';
const SEDE_DELETE_ERROR = 'No se pudo eliminar la sede. Inténtalo de nuevo.';

type SedeOutcome = { ok: true; sede: Extract<SedeResult, { status: 'ok' }>['sede'] } | { ok: false; state: SedeActionState };
type DeleteSedeOutcome =
  | { ok: true; sede: Extract<DeleteSedeResult, { status: 'ok' }>['sede'] }
  | { ok: false; state: SedeActionState };
type CookieStore = Awaited<ReturnType<typeof cookies>>;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

async function readLogo(formData: FormData): Promise<LogoFile | null> {
  const value = formData.get('logo');
  if (!(value instanceof File) || value.size === 0) return null;
  return {
    fileName: value.name,
    mime: value.type,
    size: value.size,
    bytes: new Uint8Array(await value.arrayBuffer()),
  };
}

async function mutate(operation: () => Promise<SedeResult>): Promise<SedeOutcome> {
  try {
    const result = await operation();
    if (result.status !== 'ok') {
      return { ok: false, state: { error: result.error, success: null } };
    }
    return { ok: true, sede: result.sede };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: SEDE_ERROR, success: null } };
  }
}

export async function createSedeAction(
  _previous: SedeActionState,
  formData: FormData,
): Promise<SedeActionState> {
  const outcome = await mutate(async () => {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const user = await getCurrentUser(token);
    if (!AuthorizationService.can(user, 'manageSedes', null)) {
      return { status: 'forbidden', error: 'No tienes permiso para gestionar sedes.' };
    }

    return createSede(
      user,
      {
        name: text(formData, 'name'),
        slug: text(formData, 'slug'),
        location: text(formData, 'location'),
        city: text(formData, 'city'),
        address: text(formData, 'address'),
        pastorName: text(formData, 'pastorName'),
        pastorEmail: text(formData, 'pastorEmail'),
        isMain: formData.get('isMain') === 'on',
      },
      await readLogo(formData),
      {
        sedes: new PrismaSedeRepository(),
        storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
      },
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: `Sede “${outcome.sede.name}” creada.` };
}

export async function updateSedeAction(
  _previous: SedeActionState,
  formData: FormData,
): Promise<SedeActionState> {
  const outcome = await mutate(async () => {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const user = await getCurrentUser(token);
    if (!AuthorizationService.can(user, 'manageSedes', null)) {
      return { status: 'forbidden', error: 'No tienes permiso para gestionar sedes.' };
    }

    return updateSede(
      user,
      {
        sedeId: text(formData, 'sedeId'),
        name: text(formData, 'name'),
        slug: text(formData, 'slug'),
        location: text(formData, 'location'),
        city: text(formData, 'city'),
        address: text(formData, 'address'),
        pastorName: text(formData, 'pastorName'),
        pastorEmail: text(formData, 'pastorEmail'),
        isMain: formData.get('isMain') === 'on',
        removeLogo: formData.get('removeLogo') === 'on',
      },
      await readLogo(formData),
      {
        sedes: new PrismaSedeRepository(),
        storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
      },
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: `Sede “${outcome.sede.name}” actualizada.` };
}

async function mutateDelete(
  operation: () => Promise<DeleteSedeResult>,
): Promise<DeleteSedeOutcome> {
  try {
    const result = await operation();
    if (result.status !== 'ok') {
      return { ok: false, state: { error: result.error, success: null } };
    }
    return { ok: true, sede: result.sede };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: SEDE_DELETE_ERROR, success: null } };
  }
}

function resetScopeCookieIfActive(store: CookieStore | null, slug: string): void {
  if (!store) return;
  try {
    if (store.get(SCOPE_COOKIE_NAME)?.value === slug) {
      store.delete(SCOPE_COOKIE_NAME);
    }
  } catch {
    // Restablecer el ámbito es best-effort: la sede ya se eliminó y el ámbito cae a Global.
  }
}

export async function deleteSedeAction(
  _previous: SedeActionState,
  formData: FormData,
): Promise<SedeActionState> {
  let store: CookieStore | null = null;
  const outcome = await mutateDelete(async () => {
    store = await cookies();
    const user = await getCurrentUser(store.get(SESSION_COOKIE_NAME)?.value);
    return deleteSede(user, text(formData, 'sedeId'), {
      sedes: new PrismaSedeRepository(),
      storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
    });
  });
  if (!outcome.ok) return outcome.state;

  resetScopeCookieIfActive(store, outcome.sede.slug);
  revalidateCmsLayouts();
  return { error: null, success: `Sede “${outcome.sede.name}” eliminada.` };
}
