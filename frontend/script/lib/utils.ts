import { Task, TeamColorId } from "@/types";
import { TEAM_COLORS } from "./constants";
export function getInitials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}
export function getTeamColor(colorId?: TeamColorId | string | null) {
  return TEAM_COLORS.find((c) => c.id === colorId) || TEAM_COLORS[0];
}
export function formatDate(isoStr?: string | null): string {
  if (!isoStr) return "No due date";
  try {
    const clean = isoStr.slice(0, 10);
    const d = new Date(clean + "T00:00:00");
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return isoStr;
  }
}
export function futureDateISO(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 86400000);
  return d.toISOString().split("T")[0];
}
export function relativeTime(timestamp?: string | number | null): string {
  if (!timestamp) return "Just now";
  const ms = typeof timestamp === "number" ? timestamp : new Date(timestamp).getTime();
  if (Number.isNaN(ms)) return "Just now";
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return "Just now";
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
export function isOverdue(task: Pick<Task, "dueDate" | "status">): boolean {
  if (!task.dueDate || task.status === "completed") return false;
  const today = new Date().toISOString().split("T")[0];
  return task.dueDate.slice(0, 10) < today;
}
export function normalizeSafeUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/uploads/")) return trimmed;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return null;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname || (!parsed.hostname.includes(".") && parsed.hostname !== "localhost")) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function getHostnameLabel(url?: string | null): string {
  if (!url) return "External link";
  if (url.startsWith("/uploads/")) return "Uploaded file";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "External link";
  }
}
export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
export function evaluatePasswordStrength(pwd: string): {
  score: number;
  label: string;
  colorClass: string;
  pct: number;
} {
  const value = String(pwd || "");
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/[0-9]/.test(value) || /[^a-zA-Z0-9]/.test(value)) score += 1;
  if (!value) return { score: 0, label: "Enter a password", colorClass: "pw-none", pct: 0 };
  if (score <= 1) return { score: 1, label: "Weak", colorClass: "pw-weak", pct: 25 };
  if (score === 2) return { score: 2, label: "Fair", colorClass: "pw-fair", pct: 50 };
  if (score === 3) return { score: 3, label: "Good", colorClass: "pw-good", pct: 75 };
  return { score: 4, label: "Strong", colorClass: "pw-strong", pct: 100 };
}

export function getInviteUrl(token: string): string {
  if (typeof window === "undefined") return `/invite/${encodeURIComponent(token)}`;
  return `${window.location.origin}/invite/${encodeURIComponent(token)}`;
}