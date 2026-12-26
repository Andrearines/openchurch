export interface SiteSettingsActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SETTINGS_STATE: SiteSettingsActionState = { error: null, success: null };

export interface SiteImageActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_SITE_IMAGE_STATE: SiteImageActionState = { error: null, success: null };
