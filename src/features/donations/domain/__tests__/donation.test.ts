import { describe, expect, it } from 'vitest';
import { donationInput, makeDonation } from '../../__tests__/donation-fixtures';
import { aggregateDonations, formatAmount, validateDonationInput } from '../donation';

describe('validateDonationInput', () => {
  it('normaliza nombre y monto', () => {
    expect(validateDonationInput(donationInput)).toMatchObject({
      fields: { donorName: 'Juan Pérez', amount: 12.5 },
    });
  });

  it('rechaza monto cero, negativo y más de dos decimales', () => {
    expect(validateDonationInput({ ...donationInput, amount: '0' })).toMatchObject({
      error: /mayor a cero/,
    });
    expect(validateDonationInput({ ...donationInput, amount: '-5' })).toMatchObject({
      error: /mayor a cero/,
    });
    expect(validateDonationInput({ ...donationInput, amount: '1.234' })).toMatchObject({
      error: /dos decimales/,
    });
  });

  it('exige nombre, sede y monto numérico', () => {
    expect(validateDonationInput({ ...donationInput, donorName: '' })).toMatchObject({
      error: /nombre/,
    });
    expect(validateDonationInput({ ...donationInput, sedeId: '' })).toMatchObject({
      error: /sede/,
    });
    expect(validateDonationInput({ ...donationInput, amount: 'abc' })).toMatchObject({
      error: /mayor a cero/,
    });
  });
});

describe('aggregateDonations', () => {
  it('suma SOLO confirmadas y agrupa por sede', () => {
    const report = aggregateDonations([
      makeDonation({ id: 'a', sedeId: 'sede-1', status: 'confirmed', amount: 10 }),
      makeDonation({ id: 'b', sedeId: 'sede-1', status: 'confirmed', amount: 15 }),
      makeDonation({ id: 'c', sedeId: 'sede-2', status: 'confirmed', amount: 7 }),
      makeDonation({ id: 'd', sedeId: 'sede-1', status: 'pending', amount: 999 }),
    ]);

    expect(report.confirmedCount).toBe(3);
    expect(report.totalAmount).toBe(32);
    expect(report.bySede).toEqual([
      { sedeId: 'sede-1', count: 2, total: 25 },
      { sedeId: 'sede-2', count: 1, total: 7 },
    ]);
  });

  it('devuelve ceros si no hay confirmadas', () => {
    expect(aggregateDonations([makeDonation()])).toEqual({
      confirmedCount: 0,
      totalAmount: 0,
      bySede: [],
    });
  });

  it('formatea la moneda configurada', () => {
    expect(formatAmount(12.5, 'USD')).toMatch(/12,5/);
  });
});
