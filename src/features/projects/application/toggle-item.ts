import type { SessionUser } from '@/features/auth/domain/session';
import { loadAuthorizedProject, type ChecklistDependencies, type ChecklistResult } from './create-item';

export async function toggleItem(
  user: SessionUser | null,
  itemId: string,
  done: boolean,
  dependencies: ChecklistDependencies,
  now: Date = new Date(),
): Promise<ChecklistResult> {
  const item = await dependencies.items.findById(itemId);
  if (!item) return { status: 'notfound', error: 'No se encontró la tarea.' };

  const loaded = await loadAuthorizedProject(user, item.projectId, dependencies);
  if ('error' in loaded) return loaded;

  const toggled = await dependencies.items.toggle(
    itemId,
    done,
    done ? user!.id : null,
    done ? now : null,
  );
  if (!toggled) return { status: 'notfound', error: 'No se encontró la tarea.' };
  return { status: 'ok', item: toggled };
}
