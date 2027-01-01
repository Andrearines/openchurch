'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { validateImageFileForUpload, validateImageFormData, IMAGE_TOO_LARGE_ERROR } from '@/lib/upload-limits';
import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPostAction, updatePostAction, type PostActionState } from '../actions/post-actions';
import { postCoverUrl, type Post } from '../domain/post';

const INITIAL_STATE: PostActionState = { error: null, success: null };

const UPLOAD_ERROR = `No se pudo enviar el formulario. Comprueba que la portada sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.`;

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

async function submitWithUploadGuard(
  previous: PostActionState,
  formData: FormData,
  action: (prev: PostActionState, fd: FormData) => Promise<PostActionState>,
): Promise<PostActionState> {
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

export function PostForm({ post }: { post?: Post }) {
  const baseAction = post ? updatePostAction : createPostAction;
  const [state, action, pending] = useActionState(
    (prev: PostActionState, fd: FormData) => submitWithUploadGuard(prev, fd, baseAction),
    INITIAL_STATE,
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
    if (!post && state.success) {
      setPreview(null);
      setCoverError(null);
    }
  }

  useEffect(() => {
    if (!post && state.success) formRef.current?.reset();
  }, [post, state.success]);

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
        {post ? <input type="hidden" name="postId" value={post.id} /> : null}
        <div className="grid min-w-0 gap-gutter-md sm:grid-cols-2">
          <InputField label="Título" name="title" defaultValue={post?.title} required />
          <InputField
            label="Identificador (slug)"
            name="slug"
            defaultValue={post?.slug}
            hint="Se genera desde el título si lo dejas vacío."
          />
        </div>
        <InputField
          label="Resumen"
          name="excerpt"
          defaultValue={post?.excerpt}
          required
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="post-body" className="text-label-md text-ink">
            Cuerpo
          </label>
          <textarea
            id="post-body"
            name="body"
            defaultValue={post?.body}
            rows={12}
            required
            className="min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <p className="text-body-sm text-ink-2">
            Texto plano: separa los párrafos con una línea en blanco. No se interpreta HTML.
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-gutter-sm">
          <label htmlFor="cover" className="text-label-md text-ink">
            Portada (PNG, JPEG o WebP de hasta 5 MB)
          </label>
          <input
            id="cover"
            name="cover"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={selectCover}
            aria-invalid={coverError ? true : undefined}
            aria-describedby={coverError ? 'cover-error' : undefined}
            className={`min-w-0 rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-on-primary ${coverError ? 'border-danger' : ''}`}
          />
          {coverError ? (
            <p id="cover-error" role="alert" className="text-body-sm text-danger">
              {coverError}
            </p>
          ) : null}
          <div className="flex min-w-0 flex-wrap items-center gap-gutter-md">
            {post && postCoverUrl(post) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={postCoverUrl(post)!}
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
          {pending ? 'Guardando…' : post ? 'Guardar cambios' : 'Guardar borrador'}
        </Button>
        {state.error ? <p role="alert" className="text-body-sm text-danger">{state.error}</p> : null}
        {state.success ? <p role="status" className="text-body-sm text-success">{state.success}</p> : null}
      </form>
    </Card>
  );
}
