import { describe, expect, it } from 'vitest';
import { makeItem } from '../../__tests__/fixtures';
import { calculateProgress } from '../progress';

describe('calculateProgress', () => {
  it('0% sin ítems', () => {
    expect(calculateProgress([])).toBe(0);
  });

  it('25% con 1 de 4 marcados', () => {
    expect(
      calculateProgress([
        makeItem({ done: true }),
        makeItem({ id: 'i2', done: false }),
        makeItem({ id: 'i3', done: false }),
        makeItem({ id: 'i4', done: false }),
      ]),
    ).toBe(25);
  });

  it('100% con todos marcados y nunca usa donaciones', () => {
    expect(calculateProgress([makeItem({ done: true }), makeItem({ id: 'i2', done: true })])).toBe(
      100,
    );
    expect(calculateProgress.length).toBe(1);
  });
});
