'use client';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { InputField } from '@/components/ui/input-field';
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-react';
import { validateImageFileForUpload, validateImageFormData, IMAGE_TOO_LARGE_ERROR } from '@/lib/upload-limits';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { INITIAL_SITE_IMAGE_STATE, type SiteImageActionState } from '../actions/site-action-states';
import {
  deleteSiteImageAction,
  reorderSiteImagesAction,
  updateSiteImageAction,
  uploadSiteImageAction,
} from '../actions/site-image-actions';
import { siteImageUrl, type SiteImage, type SiteImageSlotInfo } from '../domain/site-image';

const UPLOAD_ERROR = 'No se pudo enviar el formulario. Comprueba que la imagen sea PNG, JPEG o WebP de hasta 5 MB e inténtalo de nuevo.';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof (error as Error & { digest?: unknown }).digest === 'string' &&
    (error as Error & { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

async function uploadWithGuard(
  previous: SiteImageActionState,
  formData: FormData,
): Promise<SiteImageActionState> {
  try {
    return await uploadSiteImageAction(previous, formData);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    const message = error instanceof Error ? error.message : '';
    if (message.includes('Body exceeded') || message.includes('413')) {
      return { error: IMAGE_TOO_LARGE_ERROR, success: null };
    }
    return { error: UPLOAD_ERROR, success: null };
  }
}

interface SiteImageSlotProps {
  slot: SiteImageSlotInfo;
  images: readonly SiteImage[];
  emptyNote?: string;
}

interface SiteImageItemProps {
  image: SiteImage;
  index: number;
  total: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

function Feedback({ state }: { state: { error: string | null; success: string | null } }) {
  return (
    <>
      {state.error ? (
        <p role="alert" className="text-body-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="text-body-sm text-success">
          {state.success}
        </p>
      ) : null}
    </>
  );
}

function SiteImageItem({
  image,
  index,
  total,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: SiteImageItemProps) {
  const [altState, altAction, altPending] = useActionState(
    updateSiteImageAction,
    INITIAL_SITE_IMAGE_STATE,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteSiteImageAction,
    INITIAL_SITE_IMAGE_STATE,
  );
  const [confirmBaseState, setConfirmBaseState] = useState<typeof deleteState | null>(null);
  const dialogOpen = confirmBaseState !== null && deleteState === confirmBaseState;

  function submitAlt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (altPending) return;
    altAction(new FormData(event.currentTarget));
  }

  return (
    <li className="flex min-w-0 flex-col gap-gutter-md rounded border border-line bg-surface p-gutter-md sm:flex-row">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={siteImageUrl(image.objectKey)}
        alt={image.alt}
        className="h-32 w-full min-w-0 shrink-0 rounded border border-[#3A424B] bg-[#2A3037] object-cover sm:w-40"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-gutter-sm">
        <p className="text-label-md tabular-nums text-ink-2">{`${index + 1} de ${total}`}</p>
        <form onSubmit={submitAlt} className="flex min-w-0 flex-wrap items-end gap-gutter-sm">
          <input type="hidden" name="imageId" value={image.id} />
          <InputField
            id={`alt-${image.id}`}
            label={`Descripción de la imagen ${index + 1}`}
            name="alt"
            defaultValue={image.alt}
            required
            className="min-w-0 flex-1"
          />
          <Button type="submit" variant="secondary" pending={altPending}>
            Guardar descripción
          </Button>
          <Feedback state={altState} />
        </form>
        <div role="group" aria-label={`Acciones de ${image.alt}`} className="flex min-w-0 flex-wrap gap-gutter-sm">
          <Button
            type="button"
            variant="ghost"
            disabled={!canMoveUp}
            aria-label={`Subir ${image.alt}`}
            onClick={onMoveUp}
          >
            <ArrowUp aria-hidden="true" size={18} />
            Subir
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={!canMoveDown}
            aria-label={`Bajar ${image.alt}`}
            onClick={onMoveDown}
          >
            <ArrowDown aria-hidden="true" size={18} />
            Bajar
          </Button>
          {dialogOpen ? (
            <ConfirmDialog
              open
              onClose={() => setConfirmBaseState(null)}
              onConfirm={() => {
                const formData = new FormData();
                formData.append('imageId', image.id);
                startTransition(() => deleteAction(formData));
              }}
              title="Retirar imagen"
              description="Esta imagen se retirará del sitio y no se puede deshacer. ¿Confirma que desea retirarla?"
              confirmLabel="Sí, retirar"
              cancelLabel="Cancelar"
              pending={deletePending}
            />
          ) : (
            <Button
              type="button"
              variant="danger"
              aria-label={`Retirar ${image.alt}`}
              onClick={() => setConfirmBaseState(deleteState)}
            >
              <Trash2 aria-hidden="true" size={18} />
              Retirar
            </Button>
          )}
          <Feedback state={deleteState} />
        </div>
      </div>
    </li>
  );
}

export function SiteImageSlot({ slot, images, emptyNote }: SiteImageSlotProps) {
  const [uploadState, uploadAction, uploadPending] = useActionState(
    uploadWithGuard,
    INITIAL_SITE_IMAGE_STATE,
  );
  const [orderState, orderAction, orderPending] = useActionState(
    reorderSiteImagesAction,
    INITIAL_SITE_IMAGE_STATE,
  );
  const [lastImages, setLastImages] = useState(images);
  const [order, setOrder] = useState<string[]>(() => images.map((image) => image.id));
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [handledSuccess, setHandledSuccess] = useState<string | null>(null);
  const previewUrl = useRef<string | null>(null);
  const uploadFormRef = useRef<HTMLFormElement>(null);

  if (images !== lastImages) {
    setLastImages(images);
    setOrder(images.map((image) => image.id));
  }

  useEffect(
    () => () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    },
    [],
  );

  if (uploadState.success !== handledSuccess) {
    setHandledSuccess(uploadState.success);
    if (uploadState.success) {
      setPreview(null);
      setImageError(null);
    }
  }

  useEffect(() => {
    if (!uploadState.success) return;
    uploadFormRef.current?.reset();
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
  }, [uploadState.success]);

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    if (!file) {
      previewUrl.current = null;
      setPreview(null);
      setImageError(null);
      return;
    }
    const error = validateImageFileForUpload(file);
    if (error) {
      previewUrl.current = null;
      setPreview(null);
      setImageError(error);
      return;
    }
    const url = URL.createObjectURL(file);
    previewUrl.current = url;
    setImageError(null);
    setPreview({ url, name: file.name });
  }

  function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploadPending) return;
    const formData = new FormData(event.currentTarget);
    const error = validateImageFormData(formData, 'image') ?? imageError;
    if (error) {
      setImageError(error);
      return;
    }
    setImageError(null);
    uploadAction(formData);
  }

  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (orderPending) return;
    orderAction(new FormData(event.currentTarget));
  }

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    setOrder((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  const byId = new Map(images.map((image) => [image.id, image]));

  return (
    <section aria-labelledby={`gallery-${slot.slot}`} className="flex min-w-0 flex-col gap-gutter-md">
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <h3 id={`gallery-${slot.slot}`} className="font-display text-headline-md text-ink">
          {slot.label}
        </h3>
        <p className="text-body-sm text-ink-2">{slot.description}</p>
      </div>

      <form ref={uploadFormRef} onSubmit={submitUpload} className="flex min-w-0 flex-col gap-gutter-sm">
        <input type="hidden" name="slot" value={slot.slot} />
        <InputField
          id={`image-${slot.slot}`}
          label={`Imagen para ${slot.label} (PNG, JPEG o WebP de hasta 5 MB)`}
          name="image"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={selectFile}
          error={imageError ?? undefined}
        />
        <InputField
          id={`alt-${slot.slot}`}
          label={`Descripción de la imagen para ${slot.label}`}
          name="alt"
          required
          hint="Describe lo que se ve, para quienes no pueden verla."
        />
        <Button type="submit" pending={uploadPending}>
          <ImagePlus aria-hidden="true" size={18} />
          {uploadPending ? 'Subiendo…' : 'Añadir imagen'}
        </Button>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview.url}
            alt={`Vista previa para ${slot.label}`}
            className="h-24 w-full min-w-0 rounded border border-[#3A424B] bg-[#2A3037] object-cover sm:w-40"
          />
        ) : null}
        <Feedback state={uploadState} />
      </form>

      {order.length > 0 ? (
        <>
          <ol className="flex min-w-0 flex-col gap-gutter-md">
            {order.map((id, index) => {
              const image = byId.get(id);
              if (!image) return null;
              return (
                <SiteImageItem
                  key={id}
                  image={image}
                  index={index}
                  total={order.length}
                  canMoveUp={index > 0}
                  canMoveDown={index < order.length - 1}
                  onMoveUp={() => move(index, -1)}
                  onMoveDown={() => move(index, 1)}
                />
              );
            })}
          </ol>
          <form onSubmit={submitOrder} className="flex min-w-0 flex-wrap items-center gap-gutter-sm">
            <input type="hidden" name="slot" value={slot.slot} />
            {order.map((id) => (
              <input key={id} type="hidden" name="imageIds" value={id} />
            ))}
            <Button type="submit" variant="secondary" pending={orderPending}>
              Guardar orden
            </Button>
            <Feedback state={orderState} />
          </form>
        </>
      ) : (
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <p className="text-body-sm text-ink-2">Todavía no hay imágenes en esta galería.</p>
          {emptyNote ? <p className="text-body-sm text-ink-2">{emptyNote}</p> : null}
        </div>
      )}
    </section>
  );
}
