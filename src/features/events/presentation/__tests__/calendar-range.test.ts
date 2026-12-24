import { describe, expect, it } from 'vitest';
import {
  CALENDAR_VIEWS,
  addDays,
  calendarHref,
  calendarQueryRange,
  eventDateKey,
  formatDateParam,
  formatDateRangeLabel,
  formatDayLabel,
  formatPeriodLabel,
  groupEventsByDay,
  nextPeriod,
  parseCalendarView,
  parseDateParam,
  parseMonthParam,
  previousPeriod,
  resolveCalendarState,
  resolveTimeZone,
  todayInTimeZone,
  visibleDays,
} from '../calendar-range';

function utc(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

describe('calendar-range', () => {
  it('expone las vistas aprobadas en orden Semana, Mes, 3 días', () => {
    expect(CALENDAR_VIEWS).toEqual([
      { value: 'semana', label: 'Semana' },
      { value: 'mes', label: 'Mes' },
      { value: 'tres-dias', label: '3 días' },
    ]);
  });

  it('parsea vistas válidas y cae a mes ante valores inválidos o ausentes', () => {
    expect(parseCalendarView('semana')).toBe('semana');
    expect(parseCalendarView('mes')).toBe('mes');
    expect(parseCalendarView('tres-dias')).toBe('tres-dias');
    expect(parseCalendarView('trimana')).toBe('mes');
    expect(parseCalendarView(undefined)).toBe('mes');
  });

  it('valida fechas YYYY-MM-DD reales y meses YYYY-MM', () => {
    expect(formatDateParam(parseDateParam('2026-12-20')!)).toBe('2026-12-20');
    expect(parseDateParam('2026-02-30')).toBeNull();
    expect(parseDateParam('2026-13-01')).toBeNull();
    expect(parseDateParam('20-12-2026')).toBeNull();
    expect(parseDateParam(undefined)).toBeNull();

    expect(formatDateParam(parseMonthParam('2026-12')!)).toBe('2026-12-01');
    expect(parseMonthParam('2026-13')).toBeNull();
    expect(parseMonthParam('2026-00')).toBeNull();
    expect(parseMonthParam('2026-1')).toBeNull();
  });

  it('resuelve view/date y compatibilidad heredada con month', () => {
    const now = new Date('2026-12-24T02:30:00.000Z');
    expect(resolveCalendarState({}, 'America/Bogota', now)).toEqual({
      view: 'mes',
      anchor: utc('2026-12-23'),
    });
    expect(resolveCalendarState({ month: '2026-12' }, 'UTC', now)).toEqual({
      view: 'mes',
      anchor: utc('2026-12-01'),
    });
    expect(
      resolveCalendarState({ view: 'semana', date: '2026-12-20' }, 'UTC', now),
    ).toEqual({ view: 'semana', anchor: utc('2026-12-20') });
    expect(
      resolveCalendarState(
        { view: 'invalida', date: '2026-12-20', month: '2026-11' },
        'UTC',
        now,
      ),
    ).toEqual({ view: 'mes', anchor: utc('2026-12-20') });
    expect(
      resolveCalendarState({ view: 'tres-dias', date: '2026-02-31', month: '2026-11' }, 'UTC', now),
    ).toEqual({ view: 'tres-dias', anchor: utc('2026-11-01') });
  });

  it('calcula 42 días desde lunes en vista mes', () => {
    const days = visibleDays('mes', utc('2026-12-20'));
    expect(days).toHaveLength(42);
    expect(formatDateParam(days[0])).toBe('2026-11-30');
    expect(days[0].getUTCDay()).toBe(1);
    expect(formatDateParam(days[41])).toBe('2027-01-10');
  });

  it('calcula la semana de lunes a domingo y los 3 días desde el ancla', () => {
    const week = visibleDays('semana', utc('2026-12-20'));
    expect(week.map(formatDateParam)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);

    const threeDays = visibleDays('tres-dias', utc('2026-12-30'));
    expect(threeDays.map(formatDateParam)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
  });

  it('navega por unidad de vista y normaliza mes al día 1', () => {
    expect(formatDateParam(previousPeriod('mes', utc('2026-12-20')))).toBe('2026-11-01');
    expect(formatDateParam(nextPeriod('mes', utc('2026-12-20')))).toBe('2027-01-01');
    expect(formatDateParam(previousPeriod('mes', utc('2026-01-10')))).toBe('2025-12-01');

    expect(formatDateParam(previousPeriod('semana', utc('2026-12-20')))).toBe('2026-12-13');
    expect(formatDateParam(nextPeriod('semana', utc('2026-12-20')))).toBe('2026-12-27');

    expect(formatDateParam(previousPeriod('tres-dias', utc('2026-12-30')))).toBe('2026-12-27');
    expect(formatDateParam(nextPeriod('tres-dias', utc('2026-12-30')))).toBe('2027-01-02');
  });

  it('amplía la ventana de consulta [from, to) con margen de ±1 día', () => {
    const mes = calendarQueryRange('mes', utc('2026-12-01'));
    expect(formatDateParam(mes.from)).toBe('2026-11-29');
    expect(formatDateParam(mes.to)).toBe('2027-01-12');
    expect(mes.days).toHaveLength(42);

    const semana = calendarQueryRange('semana', utc('2026-12-20'));
    expect(formatDateParam(semana.from)).toBe('2026-12-13');
    expect(formatDateParam(semana.to)).toBe('2026-12-22');

    const tresDias = calendarQueryRange('tres-dias', utc('2026-12-30'));
    expect(formatDateParam(tresDias.from)).toBe('2026-12-29');
    expect(formatDateParam(tresDias.to)).toBe('2027-01-03');
  });

  it('formatea etiquetas de periodo y de día en español', () => {
    expect(formatPeriodLabel('mes', utc('2026-12-01'))).toBe('diciembre de 2026');
    expect(formatPeriodLabel('semana', utc('2026-12-20'))).toBe(
      '14 – 20 de diciembre de 2026',
    );
    expect(formatPeriodLabel('tres-dias', utc('2026-12-30'))).toBe(
      '30 de diciembre de 2026 – 1 de enero de 2027',
    );
    expect(
      formatDateRangeLabel(utc('2026-11-30'), utc('2026-12-06')),
    ).toBe('30 de noviembre – 6 de diciembre de 2026');
    expect(formatDayLabel(utc('2026-12-20'))).toBe('domingo 20 de diciembre de 2026');
  });

  it('construye enlaces con view y date conservando el baseHref', () => {
    expect(calendarHref('/web/eventos', 'semana', utc('2026-12-20'))).toBe(
      '/web/eventos?view=semana&date=2026-12-20',
    );
    expect(calendarHref('/web/templo/eventos?foo=1', 'mes', utc('2026-12-01'))).toBe(
      '/web/templo/eventos?foo=1&view=mes&date=2026-12-01',
    );
  });

  it('agrupa por fecha civil en la zona horaria de la iglesia y no por UTC', () => {
    expect(eventDateKey(new Date('2026-12-21T02:30:00.000Z'), 'America/Bogota')).toBe(
      '2026-12-20',
    );
    expect(eventDateKey(new Date('2026-12-21T02:30:00.000Z'), 'UTC')).toBe('2026-12-21');
    expect(eventDateKey(new Date('2026-12-21T02:30:00.000Z'), 'Asia/Tokyo')).toBe(
      '2026-12-21',
    );
    expect(eventDateKey(new Date('2026-12-21T02:30:00.000Z'), 'Zona/Invalida')).toBe(
      '2026-12-21',
    );
  });

  it('calcula hoy en la zona horaria y tolera zonas inválidas', () => {
    const now = new Date('2026-12-24T02:30:00.000Z');
    expect(formatDateParam(todayInTimeZone('America/Bogota', now))).toBe('2026-12-23');
    expect(formatDateParam(todayInTimeZone('UTC', now))).toBe('2026-12-24');
    expect(resolveTimeZone('America/Bogota')).toBe('America/Bogota');
    expect(resolveTimeZone('Zona/Invalida')).toBe('UTC');
    expect(resolveTimeZone(null)).toBe('UTC');
    expect(addDays(utc('2026-12-31'), 1).toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('agrupa los eventos visibles por día y descarta los que caen fuera', () => {
    const days = [utc('2026-12-20'), utc('2026-12-21')];
    const lateNight = { id: 'a', startsAt: new Date('2026-12-21T02:30:00.000Z') };
    const afternoon = { id: 'b', startsAt: new Date('2026-12-21T15:00:00.000Z') };
    const outside = { id: 'c', startsAt: new Date('2026-12-25T15:00:00.000Z') };

    const grouped = groupEventsByDay([lateNight, afternoon, outside], days, 'America/Bogota');
    expect(grouped.get('2026-12-20')?.map((event) => event.id)).toEqual(['a']);
    expect(grouped.get('2026-12-21')?.map((event) => event.id)).toEqual(['b']);
    expect(grouped.get('2026-12-25')).toBeUndefined();

    const empty = groupEventsByDay([], days, 'America/Bogota');
    expect(empty.get('2026-12-20')).toEqual([]);
    expect(empty.get('2026-12-21')).toEqual([]);
  });
});
