import { describe, expect, it } from 'vitest';
import { eventInput } from '../../__tests__/fixtures';
import {
  calendarDays,
  eventCoverUrl,
  formatMonth,
  monthStart,
  nextMonth,
  previousMonth,
  validateEventInput,
} from '../event';

describe('dominio de eventos', () => {
  it('valida rango temporal y normaliza campos', () => {
    const result = validateEventInput(eventInput);
    expect(result).toMatchObject({
      fields: { slug: 'nuevo-evento', sedeIds: [] },
    });
    expect(
      validateEventInput({ ...eventInput, endsAt: eventInput.startsAt }),
    ).toMatchObject({ error: /posterior al inicio/ });
    expect(
      validateEventInput({ ...eventInput, startsAt: 'no-fecha' }),
    ).toMatchObject({ error: /fechas válidas/ });
  });

  it('dedupe sedes seleccionadas', () => {
    const result = validateEventInput({ ...eventInput, sedeIds: ['a', 'b', 'a'] });
    expect(result).toMatchObject({ fields: { sedeIds: ['a', 'b'] } });
  });

  it('compone la URL de la portada desde RustFS', () => {
    expect(eventCoverUrl({ coverKey: 'events/a.png' })).toBe('/api/assets/events/a.png');
    expect(eventCoverUrl({ coverKey: null })).toBeNull();
  });

  it('calcula meses y una rejilla de 42 celdas', () => {
    const month = monthStart(new Date('2026-12-18T12:00:00.000Z'));
    expect(formatMonth(month)).toContain('diciembre');
    expect(nextMonth(month).getUTCMonth()).toBe(0);
    expect(previousMonth(month).getUTCMonth()).toBe(10);
    expect(calendarDays(month)).toHaveLength(42);
  });
});
