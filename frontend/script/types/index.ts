export type UserRole = "admin" | "member";
export type TaskStatus = "todo" | "in_progress" | "in_review" | "completed";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TeamColorId = "indigo" | "emerald" | "amber" | "rose" | "sky" | "violet";
export interface User {
  id: string;
  orgId: string;
  orgName?: string;
  name: string;
  email: string;
  role: UserRole;
  jobTitle: string;
  avatarColor: string;
  createdAt?: string;
  unreadCount?: number;
  assignedTaskCount?: number;
  teams?: Array<{
    id: string;
    name: string;
    color: TeamColorId;
    teamRole: string;
  }>;
}
export interface TeamMember {
  userId: string;
  teamRole: string;
  name: string;
  email: string;
  avatarColor: string;
  jobTitle?: string;
  role?: UserRole;
  joinedAt?: string;
  taskCount?: number | null;
  completedTaskCount?: number | null;
  progress?: number;
}
export interface Team {
  id: string;
  orgId: string;
  name: string;
  description: string;
  color: TeamColorId;
  createdAt: string;
  members: TeamMember[];
  taskCount?: number;
  completedTaskCount?: number;
  progress?: number;
  pendingInviteCount?: number;
}
export interface TaskLink {
  id?: string;
  taskId?: string;
  label: string;
  url: string;
  createdAt?: string;
}
export interface TaskFile {
  id?: string;
  taskId?: string | null;
  originalName?: string;
  storedName?: string | null;
  mimeType?: string;
  sizeBytes?: number;
  url: string;
  caption: string;
  sourceType?: "upload" | "external";
  createdAt?: string;
}
export interface Task {
  id: string;
  orgId: string;
  teamId: string | null;
  title: string;
  description: string;
  assigneeId: string | null;
  assigneeName?: string | null;
  assigneeAvatarColor?: string | null;
  assignedById: string | null;
  assignedByName?: string | null;
  teamName?: string | null;
  teamColor?: TeamColorId | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  referenceLinks?: TaskLink[];
  images?: TaskFile[];
  linkCount?: number;
  imageCount?: number;
}
export interface TeamDetail extends Team {
  stats: {
    total: number;
    todo: number;
    in_progress: number;
    in_review: number;
    completed: number;
    overdue: number;
    progress: number;
  };
  tasks: Task[];
  pendingInvites: Invitation[];
}
export interface Invitation {
  id: string;
  token: string;
  orgId: string;
  orgName?: string;
  teamId: string | null;
  teamName?: string | null;
  email: string;
  teamRole: string;
  status: "pending" | "accepted" | "revoked";
  createdAt: string;
}
export interface NotificationItem {
  id: string;
  userId: string;
  orgId: string;
  title: string;
  message: string;
  type: "task_assigned" | "status_changed" | "team_added" | string;
  taskId: string | null;
  taskExists?: boolean;
  isRead: boolean;
  createdAt: string;
}
export interface ActivityLog {
  id: string;
  text: string;
  createdAt: string;
}

export interface AdminOverviewData {
  role: "admin";
  kpis: {
    totalTasks: number;
    inProgressCount: number;
    activeTeams: number;
    teamMembers: number;
    pendingInvites: number;
    completedCount: number;
    completionRate: number;
  };
  statusBreakdown: Record<TaskStatus, number>;
  teamWorkload: Array<{
    id: string;
    name: string;
    color: TeamColorId;
    open: number;
    done: number;
  }>;
  recentTasks: Task[];
  recentActivity: ActivityLog[];
}
export interface MemberOverviewData {
  role: "member";
  kpis: {
    totalTasks: number;
    todoCount: number;
    activeCount: number;
    completedCount: number;
    teamsJoined: number;
    unreadNotifications: number;
  };
  statusBreakdown: Record<TaskStatus, number>;
  latestUnreadNotification: NotificationItem | null;
  myTasks: Task[];
}
export type OverviewData = AdminOverviewData | MemberOverviewData;