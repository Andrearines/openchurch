'use client';

import { useEffect, useId, useRef } from 'react';
import { ArrowLeft, CircleAlert, RotateCcw } from 'lucide-react';
import { Button } from './button';
import { Card } from './card';

const ERROR_DIGEST_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function readErrorDigest(error: unknown): string | null {
  if (error === null || (typeof error !== 'object' && typeof error !== 'function')) return null;

  let digest: unknown;
  try {
    digest = (error as { digest?: unknown }).digest;
  } catch {
    return null;
  }

  return typeof digest === 'string' && ERROR_DIGEST_PATTERN.test(digest) ? digest : null;
}

interface ErrorScreenProps {
  error: unknown;
  onRetry: () => void;
  exitHref: string;
  exitLabel?: string;
  title?: string;
  description?: string;
  note?: string;
}

export function ErrorScreen({
  error,
  onRetry,
  exitHref,
  exitLabel = 'Volver al inicio',
  title = 'Algo no salió como esperábamos',
  description = 'No pudimos completar esta vista. Puedes intentarlo de nuevo; si el problema continúa, vuelve a un lugar seguro.',
  note,
}: ErrorScreenProps) {
  const headingId = useId();
  const descriptionId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const digest = readErrorDigest(error);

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
