import { describe, expect, it } from 'vitest';
import { accountInput } from '../../__tests__/fixtures';
import { accountTypeLabel, validateBankAccount } from '../bank-account';

describe('validateBankAccount', () => {
  it('valida banco, titular, número y sede', () => {
    expect(validateBankAccount(accountInput)).toMatchObject({
      fields: { accountType: 'corriente', accountNumber: '9876-5432-1098' },
    });
  });

  it('rechaza letras y caracteres raros en el número', () => {
    expect(
      validateBankAccount({ ...accountInput, accountNumber: 'ABC123$$' }),
    ).toMatchObject({ error: /número debe/ });
    expect(validateBankAccount({ ...accountInput, accountNumber: '123' })).toMatchObject({
      error: /número debe/,
    });
  });

  it('rechaza banco o titular vacíos y sede ausente', () => {
    expect(validateBankAccount({ ...accountInput, bankName: '' })).toMatchObject({ error: /banco/ });
    expect(validateBankAccount({ ...accountInput, holder: '' })).toMatchObject({ error: /titular/ });
    expect(validateBankAccount({ ...accountInput, sedeId: '' })).toMatchObject({ error: /sede/ });
  });

  it('etiqueta el tipo en español', () => {
    expect(accountTypeLabel('ahorros')).toBe('Cuenta de ahorros');
    expect(accountTypeLabel('corriente')).toBe('Cuenta corriente');
  });
});
