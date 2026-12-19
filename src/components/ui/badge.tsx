import type { HTMLAttributes, ReactNode } from 'react';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'neutral';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  children: ReactNode;
}

const TONES: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary',
  secondary: 'bg-secondary/20 text-tertiary',
  tertiary: 'bg-tertiary/15 text-tertiary',
  neutral: 'bg-surface-2 text-ink-2',
};

export function Badge({ tone = 'neutral', className = '', children, ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-label-sm ${TONES[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
