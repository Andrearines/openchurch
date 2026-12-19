'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from './button';

type CopyState = 'idle' | 'copied' | 'error';

const LABELS: Record<CopyState, string> = {
  idle: 'Copiar',
  copied: 'Copiado',
  error: 'No se pudo copiar',
};

interface CopyButtonProps {
  value: string;
  className?: string;
}

export function CopyButton({ value, className = '' }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>('idle');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => {
      if (mounted.current) setState('idle');
    }, 2400);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    if (!navigator.clipboard?.writeText) {
      setState('error');
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      if (mounted.current) setState('copied');
    } catch {
      if (mounted.current) setState('error');
    }
  }

  return (
    <Button
      variant="secondary"
      onClick={copy}
      data-copy-state={state}
      className={`min-w-0 ${className}`}
    >
      <span aria-live="polite" className="min-w-0 truncate">
        {LABELS[state]}
      </span>
    </Button>
  );
}
