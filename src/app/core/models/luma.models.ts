export type TemplateId =
  'CINEMA' | 'SUNFLOWER' | 'COFFEE' | 'OUTDOOR' | 'ADVENTURE' | 'SURPRISE' | 'MINIMAL';

export type PlanCategory =
  'Cine' | 'Parque' | 'Cafetería' | 'Picnic' | 'Viaje' | 'Concierto' | 'Sorpresa' | 'Otro';

export type InvitationStatus =
  | 'DRAFT'
  | 'CREATED'
  | 'SHARED'
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHANGE_REQUESTED'
  | 'RESCHEDULED'
  | 'DECLINED'
  | 'COMPLETED'
  | 'CANCELLED';

export type ResponseChoice = 'ACCEPT' | 'CHANGE_TIME' | 'CHANGE_DAY' | 'DECLINE';

export type MotionIntensity = 'SUBTLE' | 'BALANCED' | 'HIGH';
export type ButtonStyle = 'PILL' | 'SOFT' | 'OUTLINE';
export type IllustrationStyle = 'SUNFLOWER' | 'BOTANICAL' | 'CINEMA' | 'MINIMAL';

export interface InvitationTheme {
  profile?: string;
  mutedTextColor?: string;
  glowColor?: string;
  gradientColors?: string[];
  shadowColor?: string;
  particleColor?: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  buttonColor: string;
  buttonTextColor: string;
  accentColor: string;
  displayFont: string;
  bodyFont: string;
  motionIntensity: MotionIntensity;
  particleDensity: number; // 0..100
  buttonStyle: ButtonStyle;
  illustrationStyle: IllustrationStyle;
  ticketStyle: 'CLASSIC' | 'FOIL' | 'EDITORIAL';
  backgroundStyle: 'SOLID' | 'RADIAL' | 'CINEMA_STAGE' | 'BOTANICAL';
}

export interface InvitationMedia {
  provider?: string;
  externalId?: number;
  attribution?: string;
  terms?: string;
  author?: string;
  width?: number;
  height?: number;
  kind?: string;
  background?: boolean;
  id: string;
  storagePath?: string; // Referencia privada en Storage, lo único que se guarda en la nube
  dataUrl: string; // Local demo Data URL or remote signed URL
  alt: string;
  isPrimary: boolean;
  focalX: number; // 0..100 (%)
  focalY: number; // 0..100 (%)
  order: number;
}

export interface InvitationSceneCopy {
  openingLine1: string;
  openingLine2Override?: string; // If empty, computed dynamically from date
  openingCta: string;
  revealHeadline: string;
  subtitle: string;
  ticketNotes: string;
  questionHeadline: string;
  confirmHeadline: string;
  confirmSublineOverride?: string; // If empty, computed dynamically from date
}

export interface InvitationLink {
  token: string;
  active: boolean;
  revokedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

export interface InvitationResponse {
  id: string;
  invitationId: string;
  idempotencyKey: string;
  choice: ResponseChoice;
  proposedTime?: string;
  proposedDate?: string;
  comment?: string;
  respondedAt: string;
  responderName?: string;
}

export interface EventHistoryEntry {
  id: string;
  timestamp: string;
  label: string;
  detail?: string;
}

export interface Movie {
  id: number;
  title: string;
  original: string;
  release: string;
  genres: string[];
  runtime?: number;
  overview: string;
  rating?: string;
  trailer?: string;
  assets: InvitationMedia[];
}
export interface Place {
  title: string;
  address: string;
  category: string;
  lat: string;
  lon: string;
  website?: string;
  hours?: string;
}
export interface Invitation {
  movie?: Movie;
  place?: Place;
  id: string;
  title: string;
  category: PlanCategory;
  templateId: TemplateId;
  recipientName: string;
  organizerName: string;
  peopleCount: number;
  eventDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm or '' (editable/pending)
  endTime: string; // HH:mm or ''
  timezone: string; // e.g. 'America/Guayaquil'
  venueName: string; // '' means editable / pending
  address: string;
  mapUrl: string;
  description: string;
  recommendations: string;
  status: InvitationStatus;
  theme: InvitationTheme;
  copy: InvitationSceneCopy;
  media: InvitationMedia[];
  link: InvitationLink;
  responses: InvitationResponse[];
  history: EventHistoryEntry[];
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: InvitationTheme;
  isBuiltin?: boolean;
}

export interface MemoryItem {
  id: string;
  invitationId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: PlanCategory;
  note: string;
  photos: InvitationMedia[];
  createdAt: string;
}

export interface LumaSettings {
  appName: string;
  defaultOrganizer: string;
  defaultTimezone: string;
  aboutHeadline: string;
  aboutBody: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  creatorPasscode?: string; // Optional light local lock in demo mode
}

export type PersistenceMode = 'LOCAL_DEMO' | 'SUPABASE_CONFIGURED';

export interface LumaStoreSnapshot {
  version: number;
  settings: LumaSettings;
  invitations: Invitation[];
  themePresets: ThemePreset[];
  memories: MemoryItem[];
}
