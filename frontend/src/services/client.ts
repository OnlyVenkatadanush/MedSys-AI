const CONFIGURED_API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE_URL = CONFIGURED_API_BASE_URL || "http://localhost:8000";

/** True only when VITE_API_BASE_URL was left unset — the one case where
 * there is no real backend to fail against, so mock data is a deliberate
 * standalone-demo mode rather than a mask over a real error. */
export const isMockMode = !CONFIGURED_API_BASE_URL;

export class ApiError extends Error {
  status?: number;
  detail?: string;
  constructor(message: string, status?: number, detail?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function readErrorDetail(res: Response): Promise<string | undefined> {
  try {
    const body = await res.clone().json();
    return typeof body?.detail === "string" ? body.detail : undefined;
  } catch {
    return undefined;
  }
}

let getAuthToken: (() => Promise<string | null>) | null = null;
let currentRoleOverride: "doctor" | "patient" | null = null;

export function setAuthTokenGetter(getter: (() => Promise<string | null>) | null) {
  getAuthToken = getter;
}

export function setActiveRoleOverride(role: "doctor" | "patient" | null) {
  currentRoleOverride = role;
}

export function getActiveRoleOverride(): "doctor" | "patient" {
  return currentRoleOverride || (localStorage.getItem("medsys_role") as "doctor" | "patient") || "doctor";
}

/**
 * Marks a browser as a demo session (no Clerk). Only used by test harnesses —
 * there is no demo login screen anymore.
 */
export function setDemoAuthenticated(value: boolean) {
  try {
    if (value) {
      localStorage.setItem("medsys_demo_authenticated", "true");
    } else {
      localStorage.removeItem("medsys_demo_authenticated");
    }
  } catch {}
}

export function isDemoAuthenticated(): boolean {
  try {
    return localStorage.getItem("medsys_demo_authenticated") === "true";
  } catch {
    return false;
  }
}

/**
 * A random id generated once per browser and persisted in localStorage.
 * Only used when there's no real Clerk session (demo mode): the backend
 * auto-provisions an isolated demo doctor/patient identity keyed by this id,
 * so two different demo browsers never collide on the same data the way the
 * old hardcoded doc_01/pat_01 fallback did.
 */
function getOrCreateDemoSessionId(): string {
  try {
    let id = localStorage.getItem("medsys_demo_session_id");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("medsys_demo_session_id", id);
    }
    return id;
  } catch {
    return "ephemeral-" + Math.random().toString(36).slice(2);
  }
}

/**
 * Builds the identity headers (Authorization + X-User-Role + X-Demo-Session-Id)
 * every request needs. Exported for the rare page that must use a raw
 * `fetch` instead of `apiFetch`/`apiUpload` — e.g. because it needs
 * `FormData`/multipart handling `apiFetch` doesn't support. Never hand-build
 * these headers (or a fake Authorization value) in a page component — that
 * bypasses real Clerk/demo identity resolution.
 */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = getAuthToken ? await getAuthToken() : null;
  const activeRole = getActiveRoleOverride();
  const headers: Record<string, string> = {
    "X-User-Role": activeRole,
    "X-Demo-Session-Id": getOrCreateDemoSessionId(),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (isMockMode) {
    return getFallbackData<T>(path);
  }
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...headers,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    throw new ApiError(`Request to ${path} failed`, res.status, await readErrorDetail(res));
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  if (isMockMode) {
    return getFallbackData<T>(path);
  }
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      ...headers,
    },
    body: formData,
  });
  if (!res.ok) {
    throw new ApiError(`Upload to ${path} failed`, res.status, await readErrorDetail(res));
  }
  return res.json() as Promise<T>;
}

export async function downloadPdfBlob(path: string, defaultFilename = "prescription.pdf"): Promise<void> {
  const headers = await authHeaders();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    headers,
  });
  if (!res.ok) {
    throw new ApiError(`Failed to download PDF (HTTP ${res.status})`, res.status, await readErrorDetail(res));
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = defaultFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

function getFallbackData<T>(_path: string): T {
  // No static/mock data: every screen must be backed by the real API.
  throw new ApiError("API base URL is not configured (set VITE_API_URL).", 0);
}

export function mockDelay<T>(value: T, ms = 400): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}
