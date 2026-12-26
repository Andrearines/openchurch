export interface SedeActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SEDE_STATE: SedeActionState = { error: null, success: null };
