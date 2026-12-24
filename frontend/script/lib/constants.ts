import { TaskPriority, TaskStatus, TeamColorId } from "@/types";
export const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "in_review", "completed"];
export const STATUS_META: Record<
  TaskStatus,
  { label: string; dotClass: string; badgeClass: string; hex: string }
> = {
  todo: {
    label: "To Do",
    dotClass: "dot-slate",
    badgeClass: "badge-status-todo",
    hex: "#94a3b8",
  },
  in_progress: {
    label: "In Progress",
    dotClass: "dot-blue",
    badgeClass: "badge-status-progress",
    hex: "#3b82f6",
  },
  in_review: {
    label: "In Review",
    dotClass: "dot-amber",
    badgeClass: "badge-status-review",
    hex: "#f59e0b",
  },
  completed: {
    label: "Completed",
    dotClass: "dot-emerald",
    badgeClass: "badge-status-completed",
    hex: "#10b981",
  },
};

export const PRIORITY_META: Record<TaskPriority, { label: string; badgeClass: string }> = {
  low: { label: "Low", badgeClass: "badge-priority-low" },
  medium: { label: "Medium", badgeClass: "badge-priority-medium" },
  high: { label: "High", badgeClass: "badge-priority-high" },
  urgent: { label: "Urgent", badgeClass: "badge-priority-urgent" },
};
export const TEAM_COLORS: Array<{
  id: TeamColorId;
  label: string;
  hex: string;
  barClass: string;
  badgeClass: string;
}> = [
  { id: "indigo", label: "Indigo", hex: "#4f46e5", barClass: "bar-indigo", badgeClass: "badge-team-indigo" },
  { id: "emerald", label: "Emerald", hex: "#10b981", barClass: "bar-emerald", badgeClass: "badge-team-emerald" },
  { id: "amber", label: "Amber", hex: "#f59e0b", barClass: "bar-amber", badgeClass: "badge-team-amber" },
  { id: "rose", label: "Rose", hex: "#f43f5e", barClass: "bar-rose", badgeClass: "badge-team-rose" },
  { id: "sky", label: "Sky", hex: "#0ea5e9", barClass: "bar-sky", badgeClass: "badge-team-sky" },
  { id: "violet", label: "Violet", hex: "#8b5cf6", barClass: "bar-violet", badgeClass: "badge-team-violet" },
];
export const PLACEHOLDER_TASK_IMAGE =
  "https://placehold.co/800x480/e2e8f0/475569?text=Image+Unavailable";