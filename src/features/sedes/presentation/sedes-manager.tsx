'use client';

import { Church } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { sedeDisplayName, sedeLogoUrl, type Sede } from '../domain/sede';
import { SedeForm } from './sede-form';

export function SedesManager({
  sedes,
  canManage,
}: {
  sedes: readonly Sede[];
  canManage: boolean;
}) {
  const [editing, setEditing] = useState<Sede | 'new' | null>(null);

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <section className="flex min-w-0 flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <SectionHeader
            title="Sedes registradas"
            count={sedes.length}
            description="Cada sede tiene su panel, su pastor y su sitio público."
          />
          {canManage ? (
            <Button type="button" onClick={() => setEditing('new')}>
              Nueva sede
            </Button>
          ) : null}
        </div>

        {sedes.length === 0 ? (
          <Card className="p-gutter-md text-body-md text-ink-2">
            Todavía no hay sedes registradas.
          </Card>
        ) : (
          <ul className="flex min-w-0 flex-col gap-gutter-sm">
            {sedes.map((sede) => (
              <li key={sede.id} className="min-w-0">
                <Card className="flex min-w-0 flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md">
                  <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
                    {sedeLogoUrl(sede) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sedeLogoUrl(sede)!}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded border border-line object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-line bg-primary-soft text-primary"
                      >
                        <Church size={20} strokeWidth={1.6} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="min-w-0 break-words text-title-md text-ink">
                        {sedeDisplayName(sede)}
                      </p>
                      <p className="min-w-0 break-all text-body-sm text-ink-2">
                        /web/{sede.slug} · {sede.pastorName} · {sede.pastorEmail}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-gutter-sm">
                    {sede.isMain ? <Badge tone="primary">Principal</Badge> : null}
                    {canManage ? (
                      <Button type="button" variant="secondary" onClick={() => setEditing(sede)}>
                        Editar
                      </Button>
                    ) : null}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManage && editing ? (
        <section className="flex min-w-0 flex-col gap-gutter-md">
          <h2 className="font-display text-headline-md text-ink">
            {editing === 'new' ? 'Nueva sede' : `Editar ${editing.name}`}
          </h2>
          <SedeForm
            key={editing === 'new' ? 'nueva' : editing.id}
            sede={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        </section>
      ) : null}
    </div>
  );
}
