export interface ChurchWriteData {
  name: string;
  contactEmail: string;
  phone: string;
  currency: string;
  timezone: string;
  logoKey: string | null;
  logoMime: string | null;
  logoSize: number | null;
}

export interface SedeWriteData {
  name: string;
  slug: string;
  location: string;
  pastorName: string;
  pastorEmail: string;
}

export interface AdminWriteData {
  name: string;
  email: string;
  passwordHash: string;
}

export interface SetupWriteData {
  church: ChurchWriteData;
  sede: SedeWriteData;
  admin: AdminWriteData;
}

export interface InstallRepository {
  isInstalled(): Promise<boolean>;
  completeSetup(data: SetupWriteData): Promise<void>;
}
