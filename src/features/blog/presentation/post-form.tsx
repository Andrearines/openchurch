'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input-field';
import { useActionState, useEffect, useState } from 'react';
import { createPostAction, updatePostAction, type PostActionState } from '../actions/post-actions';
import { postCoverUrl, type Post } from '../domain/post';

const INITIAL_STATE: PostActionState = { error: null, success: null };

export function PostForm({ post }: { post?: Post }) {
  const [state, action, pending] = useActionState(
    post ? updatePostAction : createPostAction,
    INITIAL_STATE,
  );
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return (
    <Card className="min-w-0 overflow-hidden p-gutter-lg">
      <form action={action} className="flex min-w-0 flex-col gap-gutter-md">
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
            Portada (PNG, JPEG o WebP de hasta 2 MB)
          </label>
          <input
            id="cover"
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
