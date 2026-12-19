'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { SectionHeader } from '@/components/ui/section-header';
import { useActionState } from 'react';
import {
  createItemAction,
  toggleItemAction,
  updateItemAction,
  type ProjectActionState,
} from '../actions/project-actions';
import { calculateProgress } from '../domain/progress';
import type { Project, ProjectChecklistItem } from '../domain/project';

const INITIAL: ProjectActionState = { error: null, success: null };

type Action = (
  previous: ProjectActionState,
  formData: FormData,
) => Promise<ProjectActionState>;

function run(action: Action) {
  return (formData: FormData) => {
    void action({ error: null, success: null }, formData);
  };
}

export function ChecklistPanel({
  project,
  items,
  canEdit,
}: {
  project: Project;
  items: readonly ProjectChecklistItem[];
  canEdit: boolean;
}) {
  const [state, addAction, pending] = useActionState(createItemAction, INITIAL);
  const progress = calculateProgress(items);

  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader
        title="Checklist"
        count={items.length}
        description="El avance se calcula solo con las tareas marcadas."
      />
      <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
        <span className="text-body-md text-ink-2 tabular-nums">{progress}% completado</span>
        <div
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Avance del checklist"
          className="h-2 min-w-[8rem] flex-1 overflow-hidden rounded-full bg-surface-2"
        >
          <div className="h-full rounded-full bg-secondary" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {items.length === 0 ? (
        <Card className="p-gutter-md text-body-md text-ink-2">
          Aún no hay ítems registrados. Añade la primera tarea.
        </Card>
      ) : (
        <ul className="flex min-w-0 flex-col gap-gutter-sm">
          {items.map((item) => (
            <li key={item.id} className="min-w-0">
              <Card className="flex min-w-0 flex-wrap items-center gap-gutter-sm p-gutter-md">
                <form action={run(toggleItemAction)} className="flex items-center gap-gutter-sm">
                  <input type="hidden" name="itemId" value={item.id} />
                  <input
                    type="checkbox"
                    name="done"
                    defaultChecked={item.done}
                    disabled={!canEdit}
                    aria-label={`Marcar ${item.label}`}
                    onChange={(event) => event.currentTarget.form?.requestSubmit()}
                    className="h-4 w-4 accent-primary"
                  />
                </form>
                {canEdit ? (
                  <form action={run(updateItemAction)} className="flex min-w-0 flex-1 flex-wrap items-center gap-gutter-sm">
                    <input type="hidden" name="itemId" value={item.id} />
                    <input
                      name="label"
                      defaultValue={item.label}
                      aria-label={`Etiqueta de ${item.label}`}
                      className="min-w-0 flex-1 rounded border border-line bg-surface-2 px-3 py-2 text-body-md text-ink focus:border-primary focus:outline-none"
                    />
                    <input
                      name="order"
                      type="number"
                      min={0}
                      defaultValue={item.order}
                      aria-label={`Orden de ${item.label}`}
                      className="w-16 rounded border border-line bg-surface-2 px-3 py-2 text-body-md tabular-nums text-ink focus:border-primary focus:outline-none"
                    />
                    <Button type="submit" variant="secondary">Guardar</Button>
                  </form>
                ) : (
                  <span className="min-w-0 break-words text-body-md text-ink">{item.label}</span>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {canEdit ? (
        <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
          <form action={addAction} className="flex min-w-0 flex-wrap items-end gap-gutter-sm">
            <input type="hidden" name="projectId" value={project.id} />
            <div className="min-w-0 flex-1">
              <InputField label="Nueva tarea" name="label" placeholder="Terminar la primera fase" required />
            </div>
            <InputField label="Orden" name="order" type="number" min={0} defaultValue={items.length} required />
            <Button type="submit" disabled={pending}>Añadir tarea</Button>
          </form>
          {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
          {state.success ? <p role="status" className="text-body-sm text-success">Tarea guardada.</p> : null}
        </Card>
      ) : null}
    </section>
  );
}
