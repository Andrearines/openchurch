import { describe, expect, it, vi } from 'vitest';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { cover, eventInput, makeEvent, makeRepository, NOW } from '../../__tests__/fixtures';
import { canManageEventSedes, createEvent } from '../create-event';
import { cancelEvent } from '../cancel-event';
import { updateEvent } from '../update-event';

const TO = new Date('2027-01-01T00:00:00.000Z');

function deps(initial: ReturnType<typeof makeEvent>[] = []) {
  const { rows, repository } = makeRepository(initial);
  return { rows, repository, storage: new FakeFileStorageRepository() };
}

describe('autorización por sede (Q-022)', () => {
  it('global exige permiso global; compartido exige permiso en todas', () => {
    expect(canManageEventSedes(superadmin, [])).toBe(true);
    expect(canManageEventSedes(sedeAdmin, [])).toBe(false);
    expect(canManageEventSedes(sedeAdmin, ['sede-1'])).toBe(true);
    expect(canManageEventSedes(sedeAdmin, ['sede-1', 'sede-2'])).toBe(false);
    expect(canManageEventSedes(viewer, ['sede-1'])).toBe(false);
  });
});

describe('createEvent', () => {
  it('el superadmin crea global; el editor crea en su sede', async () => {
    const global = deps();
    const createdGlobal = await createEvent(superadmin, eventInput, null, {
      events: global.repository,
      storage: global.storage,
    });
    expect(createdGlobal.status).toBe('ok');
    if (createdGlobal.status !== 'ok') return;
    expect(createdGlobal.event.sedeIds).toEqual([]);
    expect(createdGlobal.event.status).toBe('scheduled');
    expect(createdGlobal.event.authorId).toBe(superadmin.id);

    const own = deps();
    const createdOwn = await createEvent(sedeAdmin, { ...eventInput, sedeIds: ['sede-1'] }, null, {
      events: own.repository,
      storage: own.storage,
    });
    expect(createdOwn.status).toBe('ok');
  });

  it('rechaza crear solo en B o compartir A+B a un editor de A', async () => {
    for (const sedeIds of [['sede-2'], ['sede-1', 'sede-2']]) {
      const scenario = deps();
      const result = await createEvent(sedeAdmin, { ...eventInput, sedeIds }, null, {
        events: scenario.repository,
        storage: scenario.storage,
      });
      expect(result.status).toBe('forbidden');
      expect(scenario.rows).toHaveLength(0);
    }
  });

  it('un compartido A+B se guarda en una sola fila y aparece en ambos ámbitos', async () => {
    const scenario = deps();
    const result = await createEvent(
      superadmin,
      { ...eventInput, sedeIds: ['sede-1', 'sede-2'] },
      null,
      { events: scenario.repository, storage: scenario.storage },
    );

    expect(result.status).toBe('ok');
    expect(scenario.rows).toHaveLength(1);
    await expect(scenario.repository.list('sede-1', NOW, TO)).resolves.toHaveLength(1);
    await expect(scenario.repository.list('sede-2', NOW, TO)).resolves.toHaveLength(1);
    await expect(scenario.repository.list(null, NOW, TO)).resolves.toHaveLength(0);
  });

  it('rechaza fechas inválidas, portada inválida y compensa si falla la BD', async () => {
    const badDates = deps();
    await expect(
      createEvent(
        superadmin,
        { ...eventInput, endsAt: eventInput.startsAt },
        null,
        { events: badDates.repository, storage: badDates.storage },
      ),
    ).resolves.toMatchObject({ status: 'invalid', error: /posterior al inicio/ });

    const badCover = deps();
    const svg = await createEvent(
      superadmin,
      eventInput,
      cover('image/svg+xml'),
      { events: badCover.repository, storage: badCover.storage },
    );
    expect(svg.status).toBe('invalid');
    expect(badCover.storage.objects.size).toBe(0);

    const failing = deps();
    failing.repository.create = async () => {
      throw new Error('BD caída');
    };
    const failed = await createEvent(superadmin, eventInput, cover(), {
      events: failing.repository,
      storage: failing.storage,
    });
    expect(failed.status).toBe('invalid');
    expect(failing.storage.objects.size).toBe(0);
  });
});

describe('updateEvent y cancelEvent', () => {
  const shared = makeEvent({ sedeIds: ['sede-1', 'sede-2'] });

  it('un editor de A no edita ni cancela un evento compartido A+B', async () => {
    const updateScenario = deps([shared]);
    await expect(
      updateEvent(sedeAdmin, shared.id, { ...eventInput, sedeIds: ['sede-1'] }, null, {
        events: updateScenario.repository,
        storage: updateScenario.storage,
      }),
    ).resolves.toMatchObject({ status: 'forbidden' });

    const cancelScenario = deps([shared]);
    await expect(
      cancelEvent(sedeAdmin, shared.id, cancelScenario.repository),
    ).resolves.toMatchObject({ status: 'forbidden' });
    expect(cancelScenario.rows[0].status).toBe('scheduled');
  });

  it('el superadmin edita y cancela el compartido sin duplicarlo', async () => {
    const scenario = deps([shared]);
    const updated = await updateEvent(
      superadmin,
      shared.id,
      { ...eventInput, title: 'Evento renombrado', sedeIds: ['sede-1', 'sede-2'] },
      null,
      { events: scenario.repository, storage: scenario.storage },
    );
    expect(updated.status).toBe('ok');
    expect(scenario.rows).toHaveLength(1);
    await expect(scenario.repository.list('sede-2', NOW, TO)).resolves.toHaveLength(1);

    const cancelled = await cancelEvent(superadmin, shared.id, scenario.repository);
    expect(cancelled.status).toBe('ok');
    if (cancelled.status === 'ok') expect(cancelled.event.status).toBe('cancelled');
  });
});
