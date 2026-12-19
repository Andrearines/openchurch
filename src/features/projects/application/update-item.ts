import type { SessionUser } from '@/features/auth/domain/session';
import { loadAuthorizedProject, type ChecklistDependencies, type ChecklistResult } from './create-item';

export async function updateItem(
  user: SessionUser | null,
  itemId: string,
  label: string,
  order: number,
  dependencies: ChecklistDependencies,
): Promise<ChecklistResult> {
  const item = await dependencies.items.findById(itemId);
  if (!item) return { status: 'notfound', error: 'No se encontró la tarea.' };

  const loaded = await loadAuthorizedProject(user, item.projectId, dependencies);
  if ('error' in loaded) return loaded;

  const cleanLabel = label.trim();
  if (!cleanLabel) return { status: 'invalid', error: 'Escribe la tarea.' };
  if (!Number.isInteger(order) || order < 0) {
    return { status: 'invalid', error: 'El orden no es válido.' };
  }

  const updated = await dependencies.items.update(itemId, cleanLabel, order);
  if (!updated) return { status: 'notfound', error: 'No se encontró la tarea.' };
  return { status: 'ok', item: updated };
}
