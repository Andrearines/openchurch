'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import type { LogoFile } from '@/features/setup/domain/logo';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidateCmsLayouts } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { cancelEvent } from '../application/cancel-event';
import { createEvent } from '../application/create-event';
import { deleteEvent } from '../application/delete-event';
import { updateEvent } from '../application/update-event';
import { PrismaEventRepository } from '../data/event-repository';
import type { EventInput } from '../domain/event';

export interface EventActionState {
  error: string | null;
  success: string | null;
}

const SAVE_ERROR = 'No se pudo guardar el evento. Inténtalo de nuevo.';
const DELETE_ERROR = 'No se pudo eliminar el evento. Inténtalo de nuevo.';

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function inputFrom(formData: FormData): EventInput {
  return {
    title: text(formData, 'title'),
    slug: text(formData, 'slug'),
    description: text(formData, 'description'),
    location: text(formData, 'location'),
    startsAt: text(formData, 'startsAt'),
    endsAt: text(formData, 'endsAt'),
    sedeIds: formData.getAll('sedeIds').map(String),
  };
}

async function readCover(formData: FormData): Promise<LogoFile | null> {
  const value = formData.get('cover');
  if (!(value instanceof File) || value.size === 0) return null;
  return {
    fileName: value.name,
    mime: value.type,
    size: value.size,
    bytes: new Uint8Array(await value.arrayBuffer()),
  };
}

async function currentUser() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  return getCurrentUser(token);
}

function dependencies() {
  return {
    events: new PrismaEventRepository(),
    storage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
  };
}

function toState(result: { status: string; error?: string }): EventActionState {
  return result.status === 'ok'
    ? { error: null, success: 'Evento guardado.' }
    : { error: result.error ?? 'No se pudo guardar.', success: null };
}

async function mutate(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: EventActionState }> {
  try {
    const result = await operation();
    if (result.status !== 'ok') return { ok: false, state: toState(result) };
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: SAVE_ERROR, success: null } };
  }
}

export async function createEventAction(
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const outcome = await mutate(async () => {
    const user = await currentUser();
    return createEvent(user, inputFrom(formData), await readCover(formData), dependencies());
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

export async function updateEventAction(
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const outcome = await mutate(async () => {
    const user = await currentUser();
    return updateEvent(
      user,
      text(formData, 'eventId'),
      inputFrom(formData),
      await readCover(formData),
      dependencies(),
    );
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

export async function cancelEventAction(
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const outcome = await mutate(async () => {
    const user = await currentUser();
    return cancelEvent(user, text(formData, 'eventId'), new PrismaEventRepository());
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return toState({ status: 'ok' });
}

async function mutateDelete(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<{ ok: true } | { ok: false; state: EventActionState }> {
  try {
    const result = await operation();
    if (result.status !== 'ok') {
      return {
        ok: false,
        state: { error: result.error ?? DELETE_ERROR, success: null },
      };
    }
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: DELETE_ERROR, success: null } };
  }
}

export async function deleteEventAction(
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const outcome = await mutateDelete(async () => {
    const user = await currentUser();
    return deleteEvent(user, text(formData, 'eventId'), dependencies());
  });
  if (!outcome.ok) return outcome.state;

  revalidateCmsLayouts();
  return { error: null, success: 'Evento eliminado.' };
}
