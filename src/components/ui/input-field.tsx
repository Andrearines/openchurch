import type { InputHTMLAttributes, ReactNode } from 'react';

interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  trailing?: ReactNode;
}

export function InputField({
  label,
  error,
  hint,
  trailing,
  className = '',
  name,
  id,
  ...props
}: InputFieldProps) {
  const inputId = id ?? name;
  const describedBy = [hint ? `${inputId}-hint` : '', error ? `${inputId}-error` : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={inputId} className="text-label-md text-ink">
        {label}
      </label>
      <div className="relative flex min-w-0 items-center">
        <input
          id={inputId}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`min-h-11 w-full rounded border border-line bg-surface-2 px-3.5 py-2.5 text-body-md text-ink placeholder:text-ink-2 transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary ${error ? 'border-danger' : ''} ${trailing ? 'pr-11' : ''} ${className}`}
          {...props}
        />
        {trailing ? (
          <span className="absolute right-3 flex h-11 w-11 items-center justify-center text-ink-2">
            {trailing}
          </span>
        ) : null}
      </div>
      {hint ? (
        <p id={`${inputId}-hint`} className="text-body-sm text-ink-2">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
