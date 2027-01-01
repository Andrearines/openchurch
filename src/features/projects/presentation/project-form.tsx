'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { validateImageFileForUpload, validateImageFormData, IMAGE_TOO_LARGE_ERROR } from '@/lib/upload-limits';
import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  createProjectAction,
  updateProjectAction,
  type ProjectActionState,
} from '../actions/project-actions';
import { projectCoverUrl, type Project } from '../domain/project';

const INITIAL: ProjectActionState = { error: null, success: null };

const UPLOAD_ERROR = 'No se pudo enviar el formulario. Comprueba que la portada sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

async function submitWithUploadGuard(
  previous: ProjectActionState,
  formData: FormData,
  action: (prev: ProjectActionState, fd: FormData) => Promise<ProjectActionState>,
): Promise<ProjectActionState> {
  try {
    return await action(previous, formData);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    const message = error instanceof Error ? error.message : '';
    if (message.includes('Body exceeded') || message.includes('413')) {
      return { error: IMAGE_TOO_LARGE_ERROR, success: null };
    }
    return { error: UPLOAD_ERROR, success: null };
  }
}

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
  const baseAction = project ? updateProjectAction : createProjectAction;
  const [state, action, pending] = useActionState(
    (prev: ProjectActionState, fd: FormData) => submitWithUploadGuard(prev, fd, baseAction),
    INITIAL,
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const allowed = sedes.filter((sede) => allowedSedeIds.includes(sede.id));

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
    if (!project && state.success) {
      setPreview(null);
      setCoverError(null);
    }
  }

  useEffect(() => {
    if (!project && state.success) formRef.current?.reset();
  }, [project, state.success]);

  function selectCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    if (preview) URL.revokeObjectURL(preview);
    const error = validateImageFileForUpload(file);
    if (error) {
      setCoverError(error);
      setPreview(null);
      return;
    }
    setCoverError(null);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    const error = validateImageFormData(formData, 'cover') ?? coverError;
    if (error) {
      setCoverError(error);
      return;
    }
    setCoverError(null);
    startTransition(() => action(formData));
  }

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form ref={formRef} onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-gutter-md">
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
            Portada opcional (PNG, JPEG o WebP de hasta 5 MB)
          </label>
          <input
            id="project-cover"
            name="cover"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={selectCover}
            aria-invalid={coverError ? true : undefined}
            aria-describedby={coverError ? 'project-cover-error' : undefined}
            className={`min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary ${coverError ? 'border-danger' : ''}`}
          />
          {coverError ? (
            <p id="project-cover-error" role="alert" className="text-body-sm text-danger">
              {coverError}
            </p>
          ) : null}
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
