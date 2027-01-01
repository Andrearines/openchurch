'use client';

import { useEffect, useId, useRef } from 'react';
import { ArrowLeft, CircleAlert, RotateCcw } from 'lucide-react';
import { Button } from './button';
import { Card } from './card';

const ERROR_DIGEST_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Digest de producción de Next para `Body exceeded 1 MB limit` (límite por defecto). */
const BODY_LIMIT_DIGESTS = new Set(['1373561566']);

const BODY_LIMIT_PATTERN =
  /(body exceeded|bodysizelimit|payload too large|request entity too large|entity too large|failed to parse body|body size limit|exceeded .{0,20}limit|\b413\b)/i;
const CHUNK_LOAD_PATTERN =
  /(chunkloaderror|loading chunk|loading css chunk|dynamically imported module|importing a module script failed)/i;
const NETWORK_PATTERN =
  /(failed to fetch|networkerror|network error|load failed|network request failed|fetch failed|err_internet_disconnected|err_network)/i;

export interface ErrorReason {
  cause: string;
  hint: string;
}

export interface ErrorTechnicalDetail {
  name: string | null;
  message: string | null;
}

function readProperty(error: unknown, key: string): unknown {
  if (error === null || (typeof error !== 'object' && typeof error !== 'function')) return undefined;
  try {
    return (error as Record<string, unknown>)[key];
  } catch {
    return undefined;
  }
}

function readText(error: unknown, key: string): string | null {
  const value = readProperty(error, key);
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

export function readErrorDigest(error: unknown): string | null {
  const digest = readProperty(error, 'digest');
  return typeof digest === 'string' && ERROR_DIGEST_PATTERN.test(digest) ? digest : null;
}

/** Traduce errores reconocibles a una causa comprensible en español. */
export function readErrorReason(error: unknown): ErrorReason | null {
  const name = readText(error, 'name') ?? '';
  const message = readText(error, 'message') ?? '';
  const status = readProperty(error, 'status');
  const digest = readErrorDigest(error);

  if (
    status === 413 ||
    (digest !== null && BODY_LIMIT_DIGESTS.has(digest)) ||
    (name === 'PayloadTooLargeError' && BODY_LIMIT_PATTERN.test(name)) ||
    BODY_LIMIT_PATTERN.test(message)
  ) {
    return {
      cause: 'El archivo o los datos enviados son demasiado grandes.',
      hint: 'Las imágenes admiten hasta 5 MB. Prueba con un archivo más pequeño o divide el envío.',
    };
  }

  if (name === 'ChunkLoadError' || CHUNK_LOAD_PATTERN.test(message)) {
    return {
      cause: 'Se interrumpió la carga de una parte de la aplicación.',
      hint: 'Suele ocurrir tras una actualización. Reintenta; si sigue igual, recarga la página.',
    };
  }

  if (name === 'NetworkError' || NETWORK_PATTERN.test(message) || NETWORK_PATTERN.test(name)) {
    return {
      cause: 'No pudimos conectar con el servidor.',
      hint: 'Revisa tu conexión a internet e inténtalo de nuevo.',
    };
  }

  return null;
}

/** Lee solo name/message, sin stack ni propiedades adicionales del error. */
export function readErrorTechnicalDetail(error: unknown): ErrorTechnicalDetail | null {
  if (error === null || (typeof error !== 'object' && typeof error !== 'function')) return null;
  const name = readText(error, 'name');
  const message = readText(error, 'message');
  if (!name && !message) return null;
  return {
    name: name ? name.slice(0, 200) : null,
    message: message ? message.slice(0, 2000) : null,
  };
}

interface ErrorScreenProps {
  error: unknown;
  onRetry: () => void;
  exitHref: string;
  exitLabel?: string;
  title?: string;
  description?: string;
  note?: string;
  /** El detalle técnico solo se muestra en desarrollo o en el panel autenticado. */
  showTechnicalDetail?: boolean;
}

export function ErrorScreen({
  error,
  onRetry,
  exitHref,
  exitLabel = 'Volver al inicio',
  title = 'Algo no salió como esperábamos',
  description = 'No pudimos completar esta vista. Puedes intentarlo de nuevo; si el problema continúa, vuelve a un lugar seguro.',
  note,
  showTechnicalDetail = false,
}: ErrorScreenProps) {
  const headingId = useId();
  const descriptionId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const digest = readErrorDigest(error);
  const reason = readErrorReason(error);
  const technical =
    showTechnicalDetail || process.env.NODE_ENV === 'development'
      ? readErrorTechnicalDetail(error)
      : null;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      role="alert"
      aria-labelledby={headingId}
      aria-describedby={descriptionId}
      className="mx-auto flex w-full min-w-0 max-w-xl flex-col motion-reduce:transition-none"
    >
      <Card className="min-w-0 p-gutter-md motion-reduce:transition-none sm:p-gutter-lg">
        <div className="flex min-w-0 flex-col gap-gutter-md">
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-danger-ink"
          >
            <CircleAlert className="h-5 w-5" aria-hidden="true" />
          </span>

          <div className="flex min-w-0 flex-col gap-gutter-sm">
            <h1
              id={headingId}
              ref={headingRef}
              tabIndex={-1}
              className="min-w-0 break-words font-display text-headline-md text-ink focus:outline-none"
            >
              {title}
            </h1>
            <p id={descriptionId} className="measure min-w-0 text-body-md text-ink-2">
              {description}
            </p>
          </div>

          {reason ? (
            <div className="flex min-w-0 flex-col gap-gutter-xs rounded border border-danger bg-surface-2 px-gutter-md py-gutter-sm">
              <p className="min-w-0 break-words text-body-md text-ink">{reason.cause}</p>
              <p className="min-w-0 break-words text-body-sm text-ink-2">{reason.hint}</p>
            </div>
          ) : null}

          {note ? (
            <p className="min-w-0 rounded border border-line bg-surface-2 px-gutter-md py-gutter-sm text-body-sm text-ink-2">
              {note}
            </p>
          ) : null}

          {digest ? (
            <p className="min-w-0 text-body-sm text-ink-2">
              Referencia del error:{' '}
              <code className="break-all rounded border border-line bg-surface-2 px-gutter-xs py-0.5 font-mono text-ink">
                {digest}
              </code>
            </p>
          ) : null}

          {technical ? (
            <details className="min-w-0 rounded border border-line bg-surface-2 px-gutter-md py-gutter-sm text-body-sm text-ink-2">
              <summary className="cursor-pointer text-label-md text-ink">
                Detalle técnico
              </summary>
              <dl className="mt-gutter-sm flex min-w-0 flex-col gap-gutter-xs">
                {technical.name ? (
                  <div className="min-w-0">
                    <dt className="text-label-sm text-ink-2">Tipo</dt>
                    <dd className="break-all font-mono text-ink">{technical.name}</dd>
                  </div>
                ) : null}
                {technical.message ? (
                  <div className="min-w-0">
                    <dt className="text-label-sm text-ink-2">Mensaje</dt>
                    <dd className="whitespace-pre-wrap break-words font-mono text-ink">
                      {technical.message}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </details>
          ) : null}

          <div className="flex min-w-0 flex-col gap-gutter-sm sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              onClick={() => onRetry()}
              className="w-full min-h-11 motion-reduce:transition-none sm:w-auto"
            >
              <RotateCcw className="mr-gutter-sm h-4 w-4" aria-hidden="true" />
              Reintentar
            </Button>
            <a
              href={exitHref}
              className="pressable inline-flex min-h-11 w-full items-center justify-center gap-gutter-sm rounded border border-line bg-surface px-gutter-md py-2.5 text-label-lg text-ink transition-colors duration-state-change ease-state-change hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {exitLabel}
            </a>
          </div>
        </div>
      </Card>
    </section>
  );
}
