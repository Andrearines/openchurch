'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import type { LogoFile } from '@/features/setup/domain/logo';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { cancelEvent } from '../application/cancel-event';
import { createEvent } from '../application/create-event';
import { updateEvent } from '../application/update-event';
import { PrismaEventRepository } from '../data/event-repository';
import type { EventInput } from '../domain/event';

export interface EventActionState {
  error: string | null;
  success: string | null;
}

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

export async function createEventAction(
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const user = await currentUser();
  const result = await createEvent(user, inputFrom(formData), await readCover(formData), dependencies());
  if (result.status === 'ok') revalidatePath('/admin/eventos');
  return toState(result);
}

export async function updateEventAction(
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const user = await currentUser();
  const result = await updateEvent(
    user,
    text(formData, 'eventId'),
    inputFrom(formData),
    await readCover(formData),
    dependencies(),
  );
  if (result.status === 'ok') revalidatePath('/admin/eventos');
  return toState(result);
}

export async function cancelEventAction(
  _previous: EventActionState,
  formData: FormData,
): Promise<EventActionState> {
  const user = await currentUser();
  const result = await cancelEvent(user, text(formData, 'eventId'), new PrismaEventRepository());
  if (result.status === 'ok') revalidatePath('/admin/eventos');
  return toState(result);
}
