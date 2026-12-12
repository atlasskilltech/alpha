/**
 * Data shapes returned by the ALPHA API.
 * They mirror the JSON of the original Flask app one-to-one, so the real backend
 * can be plugged in later without touching any page.
 */

export type EventKind = "individual" | "team" | "pair";
export type RegStatus = "coming_soon" | "open" | "closed";
export type PlayStatus = "upcoming" | "live" | "done";

export interface AlphaEvent {
  id: number;
  slug: string;
  name: string;
  category: string;
  kind: EventKind;
  team_min: number;
  team_max: number;
  description: string;
  venue: string;
  event_date: string;
  capacity: number;
  reg_open: boolean;
  status: PlayStatus | string;
  sort: number;
  group_name: string;
  reg_status: RegStatus;
  archived: number;
  registered: number;
  status_label: string;
  is_clmeet: boolean;
}

export interface Member {
  name: string;
  phone?: string;
  email?: string;
  role?: string;
}

export interface Registration {
  id: number;
  ref: string;
  token: string;
  event_id: number;
  event: string;
  event_slug: string;
  kind: EventKind;
  name: string;
  email: string;
  phone: string;
  college: string;
  college_id: number | null;
  registered_by: string;
  dept_year: string;
  team_name: string;
  members: Member[];
  points: number | null;
  checked_in_at: string | null;
  created_at: string;
  notify: string;
}

export interface Ticket extends Registration {
  qr_text: string;
  event_rank: number | null;
  event_entries: number;
  overall_rank: number | null;
  all_registrations: { ref: string; event: string; token: string; points: number | null; checked_in_at: string | null }[];
}

export interface BoardRow {
  rank: number;
  ref: string;
  name: string;
  college: string;
  points: number;
}

export interface Board {
  id: number;
  slug: string;
  name: string;
  status: string;
  kind: EventKind;
  rows: BoardRow[];
}

export interface OverallRow {
  rank: number;
  name: string;
  college: string;
  points: number;
  events: number;
}

export interface LeaderboardMe {
  name: string;
  ref: string;
  event: string;
  points: number | null;
  event_rank: number | null;
  event_total?: number;
  registrations: { event: string; points: number | null }[];
}

export interface Leaderboard {
  events: Board[];
  overall: OverallRow[];
  me: LeaderboardMe | null;
}

export interface Countdown {
  enabled: boolean;
  label: string;
  target_ms: number | null;
  start_ms: number | null;
  target_local: string;
  now_ms: number;
}

export interface Paragraph {
  id: number;
  body: string;
}
export type ContentMap = Record<string, Paragraph[]>;

export interface Contact {
  name: string;
  email: string;
  phone: string;
}

export interface RepMe {
  college: string;
  role: "CL" | "ACL";
  cl: Contact;
  acl: Contact;
}

export interface College {
  id: number;
  name: string;
  cl_name: string;
  cl_email: string;
  cl_phone: string;
  acl_name: string;
  acl_email: string;
  acl_phone: string;
  active: boolean;
  pin_set: boolean;
  pin_set_at: string;
  registrations: number;
  pin?: string;
}

export interface RecordPerson {
  name: string;
  role: string;
  email: string;
  phone: string;
}

export interface CollegeRecord {
  id: number;
  name: string;
  active: boolean;
  cl: Contact;
  acl: Contact;
  events_count: number;
  teams_count: number;
  participants_total: number;
  events: {
    event: string;
    group: string;
    kind: EventKind;
    teams: number;
    participants: number;
    entries: { ref: string; team_name: string; captain: string; checked_in: boolean; people: RecordPerson[]; count: number }[];
  }[];
}

export interface AdminStats {
  total_registrations: number;
  unique_people: number;
  checked_in: number;
  colleges: number;
  events: { id: number; name: string; slug: string; reg_open: number | boolean; status: string; kind: EventKind; registered: number; checked_in: number }[];
  sheet_webhook: string;
  sheet_last_status: string;
}

export interface CheckinResult {
  status: "granted" | "already" | "invalid";
  message: string;
  registration?: Registration & { all_registrations: { event: string; ref: string; checked_in_at: string | null }[] };
}

export interface NotifySettings {
  channels: ("email" | "whatsapp")[];
  email_configured: boolean;
  whatsapp_configured: boolean;
  wa_template: string;
  public_base: string;
}

export interface OutboxRow {
  id: number;
  registration_id: number;
  channel: "email" | "whatsapp";
  to_addr: string;
  status: string;
  detail: string;
  created_at: string;
  sent_at: string | null;
  name: string | null;
  ref: string | null;
  event_id: number | null;
}

export interface MusicTrack {
  name: string;
  url: string;
  active: boolean;
}

export interface ContentSection {
  key: string;
  label: string;
  items: Paragraph[];
}

export type AdminRole = "super" | "dept";

/** Body sent to /api/rep/register and /api/admin/colleges/:id/register */
export interface RegisterPayload {
  event: string;
  participant?: { name: string; email: string; phone: string; dept_year?: string };
  team_name?: string;
  members?: { name: string; phone: string }[];
}
