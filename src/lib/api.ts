/**
 * The single place every page talks to the backend.
 *
 * - Default: the site's own backend (src/app/api, MySQL), same origin "/api", with cookies.
 *   NEXT_PUBLIC_API_BASE can point to another address for the API.
 * - NEXT_PUBLIC_PREVIEW_MODE=1: requests go to the in-browser preview backend (src/lib/mock/server.ts)
 *   with demo data, no server needed.
 *
 * Endpoints and JSON shapes match the original Flask app exactly.
 */
import type {
  AdminRole, AdminStats, AlphaEvent, CheckinResult, College, CollegeRecord, ContentMap, ContentSection, Countdown,
  Leaderboard, MusicTrack, NotifySettings, OutboxRow, RegisterPayload, Registration, RepMe, Ticket,
} from "./types";

const BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/+$/, "");
export const PREVIEW_MODE = process.env.NEXT_PUBLIC_PREVIEW_MODE === "1";

export class ApiError extends Error {
  constructor(public status: number, message: string, public data: Record<string, unknown> = {}) {
    super(message);
  }
}

async function raw(method: string, path: string, body?: unknown): Promise<{ status: number; data: unknown }> {
  if (PREVIEW_MODE) {
    const { previewFetch } = await import("./mock/server");
    return previewFetch(method, path, body);
  }
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const type = res.headers.get("content-type") || "";
  const data = type.includes("json") ? await res.json() : await res.text();
  return { status: res.status, data };
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { status, data } = await raw(method, path, body);
  if (status >= 400) {
    const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
    throw new ApiError(status, String(d.error || d.message || `Request failed (${status})`), d);
  }
  return data as T;
}

/**
 * Same behaviour as the original common.js `api(path, opts)`: POST when a body is given,
 * throws an Error carrying `status` and `data` when the server answers with an error.
 */
export async function legacyApi<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const method = opts.method || (opts.body !== undefined ? "POST" : "GET");
  const { status, data } = await raw(method, path, opts.body);
  if (status >= 400) {
    const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
    const err = new Error(String(d.error || d.message || "Something went wrong")) as Error & { status: number; data: unknown };
    err.status = status;
    err.data = d;
    throw err;
  }
  return data as T;
}

const get = <T>(p: string) => call<T>("GET", p);
const post = <T>(p: string, b: unknown = {}) => call<T>("POST", p, b);
const put = <T>(p: string, b: unknown = {}) => call<T>("PUT", p, b);
const del = <T>(p: string) => call<T>("DELETE", p);
const qs = (o: Record<string, string | number | undefined | null>) => {
  const s = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && s.set(k, String(v)));
  const t = s.toString();
  return t ? `?${t}` : "";
};

type Ok = { ok: boolean; message?: string; note?: string };

export const api = {
  // ---------------- public
  events: () => get<AlphaEvent[]>("/api/events"),
  ticket: (token: string) => get<Ticket>(`/api/ticket/${encodeURIComponent(token)}`),
  sendTicketLinks: (email: string) => post<Ok>("/api/tickets/send-links", { email }),
  lookupEvents: (email: string) =>
    get<{ found: boolean; message?: string; college?: string; events?: { event: string; participant: string; ref: string; checked_in: boolean }[] }>(
      `/api/events/lookup${qs({ email })}`),
  leaderboard: (ref?: string) => get<Leaderboard>(`/api/leaderboard${qs({ ref })}`),
  countdown: () => get<Countdown>("/api/countdown"),
  content: () => get<ContentMap>("/api/content"),
  musicCurrent: () => get<{ url: string; name: string }>("/api/music/current"),

  // ---------------- CL / ACL
  rep: {
    login: (email: string, pin: string) => post<{ ok: boolean; role: "CL" | "ACL" }>("/api/rep/login", { email, pin }),
    signup: (d: { role: "CL" | "ACL"; college_name: string; name: string; email: string; phone: string }) => post<Ok & { role: string }>("/api/rep/signup", d),
    forgotPin: () => post<Ok>("/api/rep/forgot-pin"),
    logout: () => post<Ok>("/api/rep/logout"),
    me: () => get<RepMe>("/api/rep/me"),
    registrations: () => get<Registration[]>("/api/rep/registrations"),
    register: (d: RegisterPayload) => post<{ ok: boolean; ref: string; token: string; ticket_url: string; message: string }>("/api/rep/register", d),
    remove: (id: number) => del<Ok>(`/api/rep/registrations/${id}`),
    resend: (id: number) => post<Ok>(`/api/rep/registrations/${id}/resend`),
  },

  // ---------------- admin
  admin: {
    login: (password: string) => post<{ ok: boolean; role: AdminRole }>("/api/admin/login", { password }),
    logout: () => post<Ok>("/api/admin/logout"),
    me: () => get<{ admin: boolean; role: AdminRole | null }>("/api/admin/me"),
    stats: () => get<AdminStats>("/api/admin/stats"),
    registrations: (f: { event_id?: number | string; college_id?: number | string; q?: string } = {}) =>
      get<Registration[]>(`/api/admin/registrations${qs(f)}`),
    deleteRegistration: (id: number) => del<Ok>(`/api/admin/registrations/${id}`),
    resend: (id: number) => post<Ok>(`/api/admin/registrations/${id}/resend`),
    clear: (confirm: string, event_id?: number | string) => post<Ok & { deleted: number }>("/api/admin/registrations/clear", { confirm, event_id }),
    score: (registration_id: number, points: number | string | null) => post<Ok>("/api/admin/score", { registration_id, points }),
    checkin: async (code: string): Promise<CheckinResult> => {
      const { status, data } = await raw("POST", "/api/admin/checkin", { code });
      if (status === 401 || status === 403) throw new ApiError(status, String((data as { error?: string })?.error || "Not allowed"));
      return data as CheckinResult;
    },
    undoCheckin: (registration_id: number) => post<Ok>("/api/admin/checkin/undo", { registration_id }),

    colleges: () => get<College[]>("/api/admin/colleges"),
    createCollege: (d: Partial<College>) => post<Ok & { id: number }>("/api/admin/colleges", d),
    updateCollege: (id: number, d: Partial<College>) => put<Ok>(`/api/admin/colleges/${id}`, d),
    deleteCollege: (id: number) => del<Ok>(`/api/admin/colleges/${id}`),
    resetPin: (id: number) => post<Ok & { pin: string; emailed_to: string[] }>(`/api/admin/colleges/${id}/reset-pin`),
    registerForCollege: (id: number, d: RegisterPayload) => post<Ok & { ref: string }>(`/api/admin/colleges/${id}/register`, d),
    collegeRecords: () => get<CollegeRecord[]>("/api/admin/college-records"),

    events: () => get<AlphaEvent[]>("/api/admin/events"),
    createEvent: (d: { name: string; category: string; kind: string; team_min?: number; team_max?: number; description?: string }) =>
      post<Ok & { slug: string }>("/api/admin/events", d),
    updateEvent: (id: number, d: Partial<AlphaEvent>) => put<Ok>(`/api/admin/events/${id}`, d),
    deleteEvent: (id: number) => del<Ok>(`/api/admin/events/${id}`),
    setRegStatus: (id: number, status: string) => put<Ok>(`/api/admin/events/${id}/reg-status`, { status }),
    setWindow: (open: boolean) => post<Ok>("/api/admin/registration-window", { open }),

    notify: () => get<NotifySettings>("/api/admin/notify"),
    setNotify: (channels: string[]) => post<Ok>("/api/admin/notify", { channels }),
    outbox: () => get<OutboxRow[]>("/api/admin/outbox"),
    saveSheet: (url: string) => post<Ok>("/api/admin/sheet", { url }),
    syncSheet: () => post<Ok & { sent: number }>("/api/admin/sheet/sync"),
    exportCsv: () => get<string>("/api/admin/export.csv"),
    backupJson: () => get<string>("/api/admin/backup.json"),

    music: () => get<MusicTrack[]>("/api/admin/music"),
    uploadMusic: async (file: File): Promise<Ok & { name: string }> => {
      if (PREVIEW_MODE) {
        const { previewUploadMusic } = await import("./mock/server");
        const r = previewUploadMusic(file);
        if (r.status >= 400) throw new ApiError(r.status, String((r.data as { error: string }).error));
        return r.data as Ok & { name: string };
      }
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${BASE}/api/admin/music`, { method: "POST", body: fd, credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new ApiError(res.status, data.error || "Upload failed");
      return data;
    },
    uploadGallery: async (file: File, replace = ""): Promise<Ok & { item: { id: string; kind: string; url: string; size: string } }> => {
      if (PREVIEW_MODE) {
        const { previewUploadGallery } = await import("./mock/server");
        const r = previewUploadGallery(file, replace);
        if (r.status >= 400) throw new ApiError(r.status, String((r.data as { error: string }).error));
        return r.data as Ok & { item: { id: string; kind: string; url: string; size: string } };
      }
      const fd = new FormData();
      fd.append("file", file);
      if (replace) fd.append("replace", replace);
      const res = await fetch(`${BASE}/api/admin/gallery`, { method: "POST", body: fd, credentials: "include" });
      const data = await res.json().catch(() => ({ error: res.status === 413 ? "The file is too large for the server" : "Upload failed" }));
      if (!res.ok) throw new ApiError(res.status, data.error || "Upload failed");
      return data;
    },
    setMusic: (name: string) => put<Ok>("/api/admin/music/active", { name }),
    deleteMusic: (name: string) => del<Ok>(`/api/admin/music/${encodeURIComponent(name)}`),

    countdown: () => get<Countdown>("/api/admin/countdown"),
    saveCountdown: (d: { enabled: boolean; label: string; target: string }) => put<Ok & Countdown>("/api/admin/countdown", d),

    content: () => get<{ sections: ContentSection[] }>("/api/admin/content"),
    addParagraph: (section: string, body: string) => post<Ok>("/api/admin/content", { section, body }),
    editParagraph: (id: number, body: string) => put<Ok>(`/api/admin/content/${id}`, { body }),
    deleteParagraph: (id: number) => del<Ok>(`/api/admin/content/${id}`),
    setDeptPassword: (password: string) => post<Ok>("/api/admin/access/dept-password", { password }),
  },
};

/** Media files can live on the API server (uploaded music) or in /public. */
export const mediaUrl = (u: string) => (!u || /^(https?:|blob:|data:)/.test(u) || PREVIEW_MODE ? u : `${BASE}${u}`);
