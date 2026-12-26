'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { deleteEventAction } from '../actions/event-actions';
import type { Event } from '../domain/event';
import type { CalendarView as CalendarViewType } from './calendar-range';
import { CalendarView, type CalendarEventItem } from './calendar-view';

const STATUS_FILTERS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'scheduled', label: 'Programados' },
  { value: 'cancelled', label: 'Cancelados' },
];

function eventForm(eventId: string): FormData {
  const data = new FormData();
  data.set('eventId', eventId);
  return data;
}

export function EventsCalendar({
  events,
  view,
  anchorDate,
  timezone,
  canManage,
}: {
  events: readonly Event[];
  view: CalendarViewType;
  anchorDate: Date;
  timezone: string;
  canManage: boolean;
}) {
  const [status, setStatus] = useState<string>('');
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedEvents, setSyncedEvents] = useState(events);
  const [confirming, setConfirming] = useState<CalendarEventItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const feedbackRef = useRef<HTMLParagraphElement>(null);

  if (events !== syncedEvents) {
    setSyncedEvents(events);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) feedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  const visibleEvents = events.filter((event) => !removedIds.has(event.id));
  const filtered = visibleEvents.filter((event) => status === '' || event.status === status);

  function requestDelete(event: CalendarEventItem) {
    if (!canManage || pending) return;
    setConfirming(event);
  }

  function confirmDelete() {
    if (!confirming || pending) return;
    const target = confirming;
    setDeleteError(null);
    setDeleteSuccess(null);
    startTransition(async () => {
      try {
        const result = await deleteEventAction({ error: null, success: null }, eventForm(target.id));
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError('No se pudo eliminar el evento. Inténtalo de nuevo.');
          setConfirming(null);
          return;
        }
        setRemovedIds((current) => {
          const next = new Set(current);
          next.add(target.id);
          return next;
        });
        setDeleteSuccess(result.success);
        setConfirming(null);
      } catch {
        setDeleteError('No se pudo eliminar el evento. Inténtalo de nuevo.');
        setConfirming(null);
      }
    });
  }

  return (
    <section className="flex min-w-0 flex-col gap-gutter-lg" aria-label="Calendario de eventos">
      <PageHeader
        title="Calendario"
        description="Eventos globales y de sede, compartidos entre varias comunidades en una sola fila."
        actions={
          canManage ? (
            <Link
              href="/admin/eventos/nuevo"
              className="inline-flex min-h-11 items-center rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Nuevo evento
            </Link>
          ) : null
        }
      />
      <FilterBar
        items={STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: filter.label,
          count: countForFilter(visibleEvents, filter.value, (event, value) => event.status === value),
        }))}
        selectedValue={status}
        onChange={setStatus}
      />
      {deleteError ? (
        <p
          ref={feedbackRef}
          role="alert"
          tabIndex={-1}
          className="text-body-sm text-danger focus:outline-none"
        >
          {deleteError}
        </p>
      ) : null}
      {deleteSuccess ? (
        <p
          ref={feedbackRef}
          role="status"
          tabIndex={-1}
          className="text-body-sm text-success focus:outline-none"
        >
          {deleteSuccess}
        </p>
      ) : null}

      <CalendarView
        events={filtered}
        view={view}
        anchorDate={anchorDate}
        timezone={timezone}
        baseHref="/admin/eventos"
        eventLink={canManage ? 'admin' : 'none'}
        emptyMessage="No hay eventos en este periodo para el ámbito elegido."
        onDeleteEvent={canManage ? requestDelete : undefined}
        deletePending={pending}
      />

      {filtered.some((event) => event.status === 'cancelled') ? (
        <Badge tone="neutral" className="w-fit bg-warning/15 text-warning">
          Cancelados incluidos
        </Badge>
      ) : null}

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar evento"
        description={
          confirming
            ? `Se eliminará el evento «${confirming.title}» del calendario y de la web. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar evento"
        cancelLabel="Cancelar"
        warning="Eliminar es definitivo; no es lo mismo que «Cancelar evento», que solo lo marca como cancelado."
        pending={pending}
      />
    </section>
  );
}
