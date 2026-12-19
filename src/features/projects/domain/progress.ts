import type { ProjectChecklistItem } from './project';

/** Avance = marcados / total. Nunca se calcula desde donaciones. */
export function calculateProgress(
  items: readonly Pick<ProjectChecklistItem, 'done'>[],
): number {
  if (items.length === 0) return 0;
  const done = items.filter((item) => item.done).length;
  return Math.round((done / items.length) * 100);
}
