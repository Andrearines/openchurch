export type AccountType = 'ahorros' | 'corriente';

export interface BankAccount {
  id: string;
  bankName: string;
  accountType: AccountType;
  accountNumber: string;
  holder: string;
  isPrimary: boolean;
  active: boolean;
  sedeId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BankAccountInput {
  bankName: string;
  accountType: string;
  accountNumber: string;
  holder: string;
  isPrimary: boolean;
  active: boolean;
  sedeId: string;
}

export type BankAccountFields = Omit<BankAccountInput, 'accountType'> & {
  accountType: AccountType;
};

const ACCOUNT_NUMBER = /^[0-9\s-]{4,34}$/;

export function validateBankAccount(
  input: BankAccountInput,
): { fields: BankAccountFields } | { error: string } {
  const fields: BankAccountFields = {
    bankName: input.bankName.trim(),
    accountType: input.accountType === 'corriente' ? 'corriente' : 'ahorros',
    accountNumber: input.accountNumber.trim(),
    holder: input.holder.trim(),
    isPrimary: input.isPrimary,
    active: input.active,
    sedeId: input.sedeId,
  };

  if (!fields.bankName) return { error: 'Escribe el nombre del banco.' };
  if (!fields.holder) return { error: 'Escribe el titular de la cuenta.' };
  if (!ACCOUNT_NUMBER.test(fields.accountNumber)) {
    return { error: 'El número debe tener entre 4 y 34 dígitos, espacios o guiones.' };
  }
  if (!fields.sedeId) return { error: 'Selecciona una sede.' };

  return { fields };
}

export function accountTypeLabel(type: AccountType): string {
  return type === 'corriente' ? 'Cuenta corriente' : 'Cuenta de ahorros';
}
