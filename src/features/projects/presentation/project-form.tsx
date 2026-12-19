'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { useActionState, useEffect, useState } from 'react';
import {
  createProjectAction,
  updateProjectAction,
  type ProjectActionState,
} from '../actions/project-actions';
import { projectCoverUrl, type Project } from '../domain/project';

const INITIAL: ProjectActionState = { error: null, success: null };

export function ProjectForm({
  project,
  sedes,
  allowedSedeIds,
  currency,
}: {
  project?: Project;
  sedes: readonly { id: string; name: string }[];
  allowedSedeIds: readonly string[];
  currency: string;
}) {
  const [state, action, pending] = useActionState(
    project ? updateProjectAction : createProjectAction,
    INITIAL,
  );
  const [preview, setPreview] = useState<string | null>(null);
  const allowed = sedes.filter((sede) => allowedSedeIds.includes(sede.id));

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form action={action} className="flex min-w-0 flex-col gap-gutter-md">
        {project ? <input type="hidden" name="projectId" value={project.id} /> : null}
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField label="Título" name="title" defaultValue={project?.title} required />
          <InputField
            label="Identificador (slug)"
            name="slug"
            defaultValue={project?.slug}
            hint="Se genera desde el título si lo dejas vacío."
          />
          <InputField
            label={`Meta (${currency})`}
            name="goalAmount"
            type="number"
            min={1}
            step="1"
            defaultValue={project?.goalAmount}
            placeholder="1000"
            required
          />
          <InputField
            label="Fecha objetivo (opcional)"
            name="targetDate"
            type="date"
            defaultValue={project?.targetDate?.toISOString().slice(0, 10)}
          />
        </div>
        <InputField
          label="Descripción"
          name="description"
          defaultValue={project?.description}
          required
        />
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-label-md text-ink">Sede</span>
          <select
            name="sedeId"
            defaultValue={project?.sedeId ?? ''}
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink focus:border-primary focus:outline-none"
          >
            {project === undefined ? <option value="">Global</option> : null}
            {allowed.map((sede) => (
              <option key={sede.id} value={sede.id}>
                {sede.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <label htmlFor="project-cover" className="text-label-md text-ink">
            Portada opcional (PNG, JPEG o WebP de hasta 2 MB)
          </label>
          <input
            id="project-cover"
            name="cover"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              setPreview(file ? URL.createObjectURL(file) : null);
            }}
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary"
          />
          <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
            {project && projectCoverUrl(project) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={projectCoverUrl(project)!}
                alt="Portada actual"
                className="h-16 w-16 rounded border border-line object-cover"
              />
            ) : null}
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt="Vista previa de la portada"
                className="h-16 w-16 rounded border border-line object-cover"
              />
            ) : null}
          </div>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : project ? 'Guardar cambios' : 'Crear proyecto'}
        </Button>
        {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
        {state.success ? <p role="status" className="text-body-sm text-success">{state.success}</p> : null}
      </form>
    </Card>
  );
}
