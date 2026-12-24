import {
  Invitation,
  NotificationItem,
  OverviewData,
  Task,
  TaskFile,
  TaskLink,
  TaskPriority,
  TaskStatus,
  Team,
  TeamColorId,
  TeamDetail,
  User,
} from "@/types";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";
const TOKEN_KEY = "taskflow_token";
export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}
export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  isMultipart = false
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (!isMultipart) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
    cache: "no-store",
  });
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json()
    : { message: await res.text() };
  if (!res.ok) {
    throw new ApiError(data?.message || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}
export const api = {
  // Auth
  signupAdmin: (payload: {
    orgName: string;
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => request<{ token: string; user: User; message: string }>("/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
  }),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User; message: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMe: () => request<{ user: User }>("/auth/me"),
  getDemoUsers: () =>
    request<{
      users: User[];
      pendingInvite: { token: string; email: string; teamRole: string } | null;
    }>("/auth/demo-users"),
  demoSwitchUser: (userId: string) =>
    request<{ token: string; user: User; message: string }>("/auth/demo-switch", {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
  // Overview
  getOverview: () => request<OverviewData>("/overview"),
  // Users
  getUsers: () => request<{ users: User[] }>("/users"),
  // Teams
  getTeams: () => request<{ teams: Team[] }>("/teams"),
  getTeamDetail: (teamId: string) => request<{ team: TeamDetail }>(`/teams/${teamId}`),
  createTeam: (payload: {
    name: string;
    description: string;
    color: TeamColorId;
    existingMembers: Array<{ userId: string; teamRole: string }>;
    invites: Array<{ email: string; teamRole: string }>;
  }) =>
    request<{ team: Team; createdInvites: Invitation[] }>("/teams", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteTeam: (teamId: string) =>
    request<{ message: string }>(`/teams/${teamId}`, { method: "DELETE" }),
  addMemberToTeam: (teamId: string, payload: { userId: string; teamRole: string }) =>
    request<{ message: string }>(`/teams/${teamId}/members`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  removeMemberFromTeam: (teamId: string, userId: string) =>
    request<{ message: string }>(`/teams/${teamId}/members/${userId}`, {
      method: "DELETE",
    }),
  // Invitations
  getInvitations: () => request<{ invitations: Invitation[] }>("/invitations"),
  createInvitation: (payload: { teamId: string | null; email: string; teamRole: string }) =>
    request<{ invitation: Invitation }>("/invitations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  revokeInvitation: (inviteId: string) =>
    request<{ message: string }>(`/invitations/${inviteId}`, { method: "DELETE" }),
  verifyInvitation: (token: string) =>
    request<{ valid: boolean; invitation: Invitation }>(`/invitations/token/${encodeURIComponent(token)}`),
  acceptInvitation: (
    token: string,
    payload: { name: string; password: string; confirmPassword: string }
  ) =>
    request<{ token: string; user: User; message: string }>(
      `/invitations/token/${encodeURIComponent(token)}/accept`,
      { method: "POST", body: JSON.stringify(payload) }
    ),

    // Tasks
  getTasks: (params?: { search?: string; status?: string; priority?: string; teamId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.status && params.status !== "all") qs.set("status", params.status);
    if (params?.priority && params.priority !== "all") qs.set("priority", params.priority);
    if (params?.teamId && params.teamId !== "all") qs.set("teamId", params.teamId);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ tasks: Task[] }>(`/tasks${suffix}`);
  },
  getTask: (taskId: string) => request<{ task: Task }>(`/tasks/${taskId}`),
  createTask: (payload: {
    title: string;
    description: string;
    assigneeId: string;
    teamId: string | null;
    priority: TaskPriority;
    dueDate: string;
    referenceLinks: TaskLink[];
    images: TaskFile[];
  }) =>
    request<{ task: Task; message: string }>("/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTask: (
    taskId: string,
    payload: {
      title: string;
      description: string;
      assigneeId: string;
      teamId: string | null;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string;
      referenceLinks: TaskLink[];
      images: TaskFile[];
    }
  ) =>
    request<{ task: Task; message: string }>(`/tasks/${taskId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  updateTaskStatus: (taskId: string, status: TaskStatus) =>
    request<{ message: string; status: TaskStatus }>(`/tasks/${taskId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  deleteTask: (taskId: string) =>
    request<{ message: string }>(`/tasks/${taskId}`, { method: "DELETE" }),
  // Notifications
  getNotifications: () =>
    request<{ notifications: NotificationItem[]; unreadCount: number }>("/notifications"),
  markNotificationRead: (notifId: string) =>
    request<{ notification: NotificationItem }>(`/notifications/${notifId}/read`, {
      method: "PATCH",
    }),
  markAllNotificationsRead: () =>
    request<{ message: string }>("/notifications/read-all", { method: "PATCH" }),
  // Files
  uploadFile: (file: File, options?: { taskId?: string; caption?: string }) => {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.taskId) formData.append("taskId", options.taskId);
    if (options?.caption) formData.append("caption", options.caption);
    return request<{ file: TaskFile }>("/files/upload", { method: "POST", body: formData }, true);
  },
  deleteFile: (fileId: string) =>
    request<{ message: string }>(`/files/${fileId}`, { method: "DELETE" }),
};