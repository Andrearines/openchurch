export interface RoleActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_ROLE_STATE: RoleActionState = { error: null, success: null };

export interface InviteActionState {
  error: string | null;
  link: string | null;
  emailSent: boolean;
  emailStatus: string | null;
}

export const INITIAL_INVITE_STATE: InviteActionState = {
  error: null,
  link: null,
  emailSent: false,
  emailStatus: null,
};

export interface AcceptActionState {
  error: string | null;
}

export const INITIAL_ACCEPT_STATE: AcceptActionState = { error: null };

export interface InvitationDeleteActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_INVITATION_DELETE_STATE: InvitationDeleteActionState = {
  error: null,
  success: null,
};
