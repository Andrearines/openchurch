'use client';

import { Search } from 'lucide-react';
import Link from 'next/link';

interface FilterBarItem {
  value: string;
  label: string;
  count?: number;
}

interface FilterBarSearch {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

interface FilterBarProps {
  items?: readonly FilterBarItem[];
  selectedValue?: string;
  onChange?: (value: string) => void;
  search?: FilterBarSearch;
  'aria-label'?: string;
}

export function countForFilter<T>(
  items: readonly T[],
  value: string,
  matches: (item: T, value: string) => boolean,
): number {
  return value === '' ? items.length : items.filter((item) => matches(item, value)).length;
}

export function FilterBar({
  items,
  selectedValue,
  onChange,
  search,
  'aria-label': ariaLabel = 'Filtros',
}: FilterBarProps) {
  return (
    <nav aria-label={ariaLabel} className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-sm">
      {items != null && items.length > 0 ? (
        <div className="flex min-w-0 flex-wrap gap-gutter-xs overflow-x-auto">
          {items.map((item) => {
            const active = selectedValue === item.value;
            return (
              <Link
                key={item.value}
                href="#"
                onClick={(event) => {
                  event.preventDefault();
                  onChange?.(item.value);
                }}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 min-w-fit items-center rounded-full border border-line px-3 py-1.5 text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-2 text-ink-2 hover:text-primary'
                } ${item.count != null ? 'tabular-nums' : ''}`}
              >
                {item.label}
                {item.count != null ? (
                  <span className="ml-gutter-xs opacity-80">{item.count}</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : null}
      {search ? (
        <div className="relative min-w-0 flex-1">
          <span className="absolute left-3 flex h-11 w-11 items-center justify-center text-ink-2">
            <Search size={18} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <input
            type="search"
            name={search.label}
            value={search.value}
            onChange={(event) => search.onChange(event.currentTarget.value)}
            placeholder={search.placeholder ?? `Buscar ${search.label.toLowerCase()}`}
            aria-label={search.label}
            className="min-w-0 min-h-11 pl-11 pr-3 py-2.5 rounded border border-line bg-surface-2 text-body-md text-ink placeholder:text-ink-2 transition-colors duration-state-change ease-state-change focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      ) : null}
    </nav>
  );
}
