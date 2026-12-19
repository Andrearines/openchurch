export type DonationStatus = 'pending' | 'confirmed';

export interface Donation {
  id: string;
  sedeId: string;
  donorName: string;
  amount: number;
  currency: string;
  note: string | null;
  bankAccountId: string | null;
  status: DonationStatus;
  declaredAt: Date;
  confirmedById: string | null;
  confirmedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DonationWriteData {
  sedeId: string;
  donorName: string;
  amount: number;
  currency: string;
  note: string | null;
  bankAccountId: string | null;
}

export interface DonationInput {
  donorName: string;
  amount: string;
  note: string;
  sedeId: string;
  bankAccountId: string | null;
}

export interface DonationReport {
  confirmedCount: number;
  totalAmount: number;
  bySede: { sedeId: string; count: number; total: number }[];
}

export function validateDonationInput(
  input: DonationInput,
): { fields: DonationWriteData } | { error: string } {
  const donorName = input.donorName.trim();
  const amount = Number(input.amount);
  const note = input.note.trim() || null;

  if (!donorName) return { error: 'Escribe el nombre de quien donó.' };
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'El monto debe ser mayor a cero.' };
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
    return { error: 'El monto admite hasta dos decimales.' };
  }
  if (!input.sedeId) return { error: 'La donación debe pertenecer a una sede.' };

  return {
    fields: {
      sedeId: input.sedeId,
      donorName,
      amount,
      currency: '',
      note,
      bankAccountId: input.bankAccountId,
    },
  };
}

/** Reportes sobre confirmadas únicamente; nunca sobre pendientes ni donaciones globales. */
export function aggregateDonations(donations: readonly Donation[]): DonationReport {
  const confirmed = donations.filter((donation) => donation.status === 'confirmed');
  const bySede = new Map<string, { sedeId: string; count: number; total: number }>();

  for (const donation of confirmed) {
    const entry = bySede.get(donation.sedeId) ?? { sedeId: donation.sedeId, count: 0, total: 0 };
    entry.count += 1;
    entry.total += donation.amount;
    bySede.set(donation.sedeId, entry);
  }

  return {
    confirmedCount: confirmed.length,
    totalAmount: confirmed.reduce((sum, donation) => sum + donation.amount, 0),
    bySede: [...bySede.values()],
  };
}

export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat('es', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
