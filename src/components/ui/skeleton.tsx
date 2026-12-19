import type { HTMLAttributes } from 'react';

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  label?: string;
}

export function Skeleton({ label, className = '', ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden={label ? undefined : true}
      role={label ? 'status' : undefined}
      aria-label={label}
      className={`motion-safe:animate-pulse rounded bg-surface-2 ${className}`}
      {...props}
    />
  );
}
