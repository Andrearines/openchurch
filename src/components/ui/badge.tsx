import type { HTMLAttributes, ReactNode } from 'react';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'neutral' | 'success' | 'warning' | 'danger';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  children: ReactNode;
}

const TONES: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary',
  secondary: 'bg-accent/15 text-ink dark:text-accent',
  tertiary: 'bg-surface-2 text-ink-2',
  neutral: 'border border-line text-ink-2',
  success: 'bg-success/15 text-ink dark:text-success',
  warning: 'bg-warning/15 text-ink dark:text-warning',
  danger: 'border border-danger/40 bg-surface text-danger',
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
