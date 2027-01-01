'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { SectionHeader } from '@/components/ui/section-header';
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createItemAction,
  toggleItemAction,
  updateItemAction,
  type ProjectActionState,
} from '../actions/project-actions';
import { calculateProgress } from '../domain/progress';
import type { Project, ProjectChecklistItem } from '../domain/project';

const INITIAL: ProjectActionState = { error: null, success: null };

async function normalize(
  action: (
    previous: ProjectActionState,
    formData: FormData,
  ) => Promise<ProjectActionState>,
  previous: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  return (await action(previous, formData)) ?? INITIAL;
}

function ChecklistItemRow({
  item,
  canEdit,
}: {
  item: ProjectChecklistItem;
  canEdit: boolean;
}) {
  const [toggleState, toggleAction, togglePending] = useActionState(
    (previous: ProjectActionState, formData: FormData) =>
      normalize(toggleItemAction, previous, formData),
    INITIAL,
  );
  const [updateState, updateAction, updatePending] = useActionState(
    (previous: ProjectActionState, formData: FormData) =>
      normalize(updateItemAction, previous, formData),
    INITIAL,
  );

  function handleToggle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || togglePending) return;
    startTransition(() => toggleAction(new FormData(event.currentTarget)));
  }

  function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || updatePending) return;
    startTransition(() => updateAction(new FormData(event.currentTarget)));
  }

  return (
    <li className="min-w-0">
      <Card className="flex min-w-0 flex-wrap items-center gap-gutter-sm p-gutter-md">
        <form onSubmit={handleToggle} className="flex items-center gap-gutter-sm">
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
          <form
            onSubmit={handleUpdate}
            className="flex min-w-0 flex-1 flex-wrap items-center gap-gutter-sm"
          >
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
            <Button type="submit" variant="secondary" pending={updatePending}>
              Guardar
            </Button>
            {updateState.error ? (
              <p role="alert" className="w-full text-body-sm text-danger">
                {updateState.error}
              </p>
            ) : null}
            {updateState.success ? (
              <p role="status" className="w-full text-body-sm text-success">
                Tarea guardada.
              </p>
            ) : null}
          </form>
        ) : (
          <span className="min-w-0 break-words text-body-md text-ink">{item.label}</span>
        )}
        {toggleState.error ? (
          <p role="alert" className="w-full text-body-sm text-danger">
            {toggleState.error}
          </p>
        ) : null}
      </Card>
    </li>
  );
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
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const addFormRef = useRef<HTMLFormElement>(null);
  const progress = calculateProgress(items);

  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
  }

  useEffect(() => {
    if (state.success) addFormRef.current?.reset();
  }, [state.success]);

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    startTransition(() => addAction(new FormData(event.currentTarget)));
  }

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
            <ChecklistItemRow key={item.id} item={item} canEdit={canEdit} />
          ))}
        </ul>
      )}

      {canEdit ? (
        <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
          <form
            ref={addFormRef}
            onSubmit={handleAdd}
            className="flex min-w-0 flex-wrap items-end gap-gutter-sm"
          >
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
