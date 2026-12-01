// WAEC practice history: device-local ONLY, never synced. Mirrors the
// local-history half of app/jamb-practice/sync.ts — the WAEC sample has
// no Supabase sync at all, so this module owns the whole store: completed
// attempts are recorded in localStorage and read back for the progress
// dashboard and the recent-practice list. Nothing leaves the device.

export interface Attempt {
  id: string;
  createdAt: string; // ISO timestamp of completion
  subject: string;
  year: string;
  size: number;
  mode: "practice" | "study";
  correct: number;
  total: number;
}

const HISTORY_KEY = "sd-waec-history-v1";
const HISTORY_LIMIT = 20;

export function loadHistory(): Attempt[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a): a is Attempt =>
        a && typeof a.id === "string" && typeof a.correct === "number" && typeof a.total === "number",
    );
  } catch {
    return [];
  }
}

function saveHistory(attempts: Attempt[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(attempts.slice(0, HISTORY_LIMIT)));
  } catch {
    // Storage full or unavailable: history is a nicety, never fatal.
  }
}

// Record a completed attempt locally. Returns the stored attempt.
// Never throws.
export function recordAttempt(
  attempt: Omit<Attempt, "id" | "createdAt">,
): Attempt {
  const stored: Attempt = {
    ...attempt,
    id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  saveHistory([stored, ...loadHistory()]);
  return stored;
}

export function clearHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
