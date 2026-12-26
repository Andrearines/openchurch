export interface AccountActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_ACCOUNT_DELETE_STATE: AccountActionState = { error: null, success: null };

export interface DonationActionState {
  error: string | null;
  success: string | null;
}

export interface DonationDeleteActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_DONATION_DELETE_STATE: DonationDeleteActionState = {
  error: null,
  success: null,
};

export interface PublicDonationActionState {
  status: 'idle' | 'success' | 'error';
  message: string;
}
