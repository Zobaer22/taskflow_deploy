"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  Loader2,
  Plus,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { StatusDonutChart } from "@/components/charts/StatusDonutChart";
import { TeamWorkloadBarChart } from "@/components/charts/TeamWorkloadBarChart";
import { TaskAttachmentBadges } from "@/components/task/TaskAttachmentBadges";
import { TaskDetailModal } from "@/components/task/TaskDetailModal";
import { TaskEditorModal } from "@/components/task/TaskEditorModal";
import { CreateTeamModal } from "@/components/teams/CreateTeamModal";
import { InviteLinkModal } from "@/components/teams/InviteLinkModal";
import { ConfirmModal } from "@/components/UI/ConfirmModal";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/UI/ToastProvider";
import { api } from "@/lib/api";
import { PRIORITY_META, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { formatDate, getTeamColor, isOverdue, relativeTime } from "@/lib/utils";
import { Invitation, OverviewData, Task, TaskStatus, Team } from "@/types";

export default function DashboardOverviewPage() {
  const {
    user,
    orgUsers,
    refreshNotifications,
    refreshOrgUsers,
    refreshTrigger,
    triggerRefresh,
  } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  const [createdInvites, setCreatedInvites] = useState<Invitation[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.getOverview();
      setData(res);
    } catch (err) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Could not load overview.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, refreshTrigger]);

  const openAssignModal = async () => {
    const [tRes] = await Promise.all([api.getTeams(), refreshOrgUsers()]);
    setTeams(tRes.teams);
    setAssignOpen(true);
  };

  const handleStatusChange = async (taskId: string, status: TaskStatus) => {
    try {
      const res = await api.updateTaskStatus(taskId, status);
      showToast("Status Updated", res.message, "success");
      loadOverview();
      refreshNotifications();
    } catch (err) {
      showToast(
        "Update Failed",
        err instanceof Error ? err.message : "Error",
        "error"
      );
    }
  };

  const handleDeleteTask = async () => {
    if (!deleteTarget) return;
    try {
      const res = await api.deleteTask(deleteTarget.id);
      showToast("Task Deleted", res.message, "info");
      setDeleteTarget(null);
      setDetailTaskId(null);
      loadOverview();
    } catch (err) {
      showToast(
        "Delete Failed",
        err instanceof Error ? err.message : "Error",
        "error"
      );
    }
  };

  if (loading || !data || !user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
        <p className="text-xs font-semibold">Loading overview...</p>
      </div>
    );
  }

  const modals = (
    <>
      <TaskDetailModal
        taskId={detailTaskId}
        isAdmin={user.role === "admin"}
        onClose={() => setDetailTaskId(null)}
        onStatusChanged={() => {
          loadOverview();
          refreshNotifications();
        }}
        onEdit={async (task) => {
          setDetailTaskId(null);
          const tRes = await api.getTeams();
          setTeams(tRes.teams);
          setEditingTask(task);
        }}
        onDelete={(task) => setDeleteTarget(task)}
      />
      <TaskEditorModal
        open={assignOpen || !!editingTask}
        mode={editingTask ? "edit" : "create"}
        task={editingTask}
        users={orgUsers}
        teams={teams}
        onClose={() => {
          setAssignOpen(false);
          setEditingTask(null);
        }}
        onSaved={() => {
          loadOverview();
          refreshNotifications();
        }}
      />
      <CreateTeamModal
        open={createTeamOpen}
        onClose={() => setCreateTeamOpen(false)}
        existingMembers={orgUsers}
        onCreated={(team, invites) => {
          triggerRefresh();
          if (invites.length > 0) setCreatedInvites(invites);
          router.push(`/dashboard/teams/${team.id}`);
        }}
      />
      <InviteLinkModal
        invites={createdInvites}
        onClose={() => setCreatedInvites([])}
      />
      <ConfirmModal
        open={!!deleteTarget}
        title="Delete Task"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Task"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteTask}
      />
    </>
  );

  // ==================== MEMBER DASHBOARD ====================
  if (data.role === "member") {
    const memberKpis = [
      {
        label: "Assigned to Me",
        value: data.kpis.totalTasks,
        sub: "Total active & finished",
        icon: CheckSquare,
        tone: "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 dark:text-indigo-300",
        onClick: () => router.push("/dashboard/tasks"),
      },
      {
        label: "To Do",
        value: data.kpis.todoCount,
        sub: "Waiting to start",
        icon: Clock,
        tone: "text-slate-600 bg-slate-100 dark:bg-slate-700/60 dark:text-slate-300",
        onClick: () => router.push("/dashboard/tasks?status=todo"),
      },
      {
        label: "In Progress / Review",
        value: data.kpis.activeCount,
        sub: "Currently underway",
        icon: Sparkles,
        tone: "text-blue-600 bg-blue-50 dark:bg-blue-500/20 dark:text-blue-300",
        onClick: () => router.push("/dashboard/tasks?status=active"),
      },
      {
        label: "Completed",
        value: data.kpis.completedCount,
        sub: `${data.kpis.teamsJoined} team${data.kpis.teamsJoined === 1 ? "" : "s"} joined`,
        icon: CheckCircle2,
        tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/20 dark:text-emerald-300",
        onClick: () => router.push("/dashboard/tasks?status=completed"),
      },
    ];

    return (
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-br from-[#0b1120] via-[#151c36] to-[#1e1b4b] p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-slate-200 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Member Dashboard
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Hello, {user.name}
            </h1>
            <p className="text-xs text-slate-300 mt-1 max-w-xl">
              View your assigned tasks below and update their status whenever you
              make progress or finish.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/notifications")}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-2 transition"
          >
            <Bell className="w-4 h-4" />
            {data.kpis.unreadNotifications > 0
              ? `${data.kpis.unreadNotifications} Unread Alert${
                  data.kpis.unreadNotifications > 1 ? "s" : ""
                }`
              : "All Caught Up"}
          </button>
        </div>

        {/* Latest Unread Notification */}
        {data.latestUnreadNotification && (
          <div className="rounded-2xl bg-indigo-50/80 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                  {data.latestUnreadNotification.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {data.latestUnreadNotification.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.push("/dashboard/notifications")}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition"
            >
              View Notifications
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {memberKpis.map(({ label, value, sub, icon: Icon, tone, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className="text-left bg-white dark:bg-[#162033] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 shadow-sm flex items-center gap-3.5 transition"
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tone}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {label}
                </p>
                <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                  {value}
                </p>
                <p className="text-[10px] text-slate-400 truncate">{sub}</p>
              </div>
            </button>
          ))}
        </div>

        {/* My Tasks List */}
        <div className="bg-white dark:bg-[#162033] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold">My Tasks</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Change status directly using the dropdown or move cards in the
                board view.
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push("/dashboard/tasks?mode=board")}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              Open Board View &rarr;
            </button>
          </div>

          {data.myTasks.length === 0 ? (
            <div className="p-10 text-center space-y-1">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No tasks assigned to you yet.
              </p>
              <p className="text-xs text-slate-400">
                When your admin assigns a task, you will receive an instant
                notification here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.myTasks.map((task) => {
                const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                const overdue = isOverdue(task);
                return (
                  <div
                    key={task.id}
                    className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                  >
                    <div
                      className="min-w-0 flex-1 cursor-pointer"
                      onClick={() => setDetailTaskId(task.id)}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                        <span
                          className={`badge badge-upper ${pMeta.badgeClass}`}
                        >
                          {pMeta.label}
                        </span>
                        {task.teamName && (
                          <span
                            className={`badge ${
                              getTeamColor(task.teamColor).badgeClass
                            }`}
                          >
                            {task.teamName}
                          </span>
                        )}
                        {overdue && (
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                            Overdue
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-sm font-bold ${
                          task.status === "completed"
                            ? "line-through opacity-60"
                            : ""
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                        {task.description}
                      </p>
                      <TaskAttachmentBadges task={task} />
                      <p
                        className={`text-[11px] font-medium flex items-center gap-1.5 mt-2 ${
                          overdue ? "text-rose-600" : "text-slate-400"
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" /> Due{" "}
                        {formatDate(task.dueDate)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(
                            task.id,
                            e.target.value as TaskStatus
                          )
                        }
                        className="px-3 py-1.5 text-xs font-bold bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-indigo-500"
                      >
                        {STATUS_ORDER.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_META[s].label}
                          </option>
                        ))}
                      </select>

                      {task.status !== "completed" ? (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(task.id, "completed")}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition"
                        >
                          <Check className="w-3.5 h-3.5" /> Finish
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-xl flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Done
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {modals}
      </div>
    );
  }

  // ==================== ADMIN DASHBOARD ====================
  const isEmptyOrg =
    data.kpis.activeTeams === 0 &&
    data.kpis.teamMembers === 0 &&
    data.kpis.pendingInvites === 0 &&
    data.kpis.totalTasks === 0;

  const adminKpis = [
    {
      label: "Total Tasks",
      value: data.kpis.totalTasks,
      sub: `${data.kpis.inProgressCount} currently in progress`,
      icon: CheckSquare,
      tone: "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 dark:text-indigo-300",
      onClick: () => router.push("/dashboard/tasks"),
    },
    {
      label: "Active Teams",
      value: data.kpis.activeTeams,
      sub:
        data.kpis.activeTeams === 1
          ? "1 department"
          : `${data.kpis.activeTeams} departments`,
      icon: FolderKanban,
      tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/20 dark:text-emerald-300",
      onClick: () => router.push("/dashboard/teams"),
    },
    {
      label: "Team Members",
      value: data.kpis.teamMembers,
      sub:
        data.kpis.pendingInvites > 0
          ? `${data.kpis.pendingInvites} pending invite${
              data.kpis.pendingInvites > 1 ? "s" : ""
            }`
          : "Across all roles",
      icon: UserPlus,
      tone: "text-violet-600 bg-violet-50 dark:bg-violet-500/20 dark:text-violet-300",
      onClick: () => router.push("/dashboard/teams"),
    },
    {
      label: "Completion Rate",
      value: `${data.kpis.completionRate}%`,
      sub: `${data.kpis.completedCount} of ${data.kpis.totalTasks} tasks done`,
      icon: CheckCircle2,
      tone: "text-amber-600 bg-amber-50 dark:bg-amber-500/20 dark:text-amber-300",
      onClick: () => router.push("/dashboard/tasks?status=completed"),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Admin Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0b1120] via-[#151c36] to-[#1e1b4b] p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-slate-200 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Admin Command Center
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            {user.orgName || "Organization"} Overview
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">
            Monitor team workload, invite members via link, assign work, and
            track delivery in real time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              refreshOrgUsers();
              setCreateTeamOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" /> Create Team
          </button>
          <button
            type="button"
            onClick={openAssignModal}
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
          >
            <CheckSquare className="w-4 h-4 text-indigo-600" /> Assign Task
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {adminKpis.map(({ label, value, sub, icon: Icon, tone, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="text-left bg-white dark:bg-[#162033] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 shadow-sm flex items-center gap-3.5 transition"
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tone}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {label}
              </p>
              <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                {value}
              </p>
              <p className="text-[10px] text-slate-400 truncate">{sub}</p>
            </div>
          </button>
        ))}
      </div>

      {isEmptyOrg ? (
        <div className="bg-white dark:bg-[#162033] rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-12 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold">
            Your organization is ready!
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
            Create your first team, invite members by email link, assign roles,
            and start tracking tasks.
          </p>
          <button
            type="button"
            onClick={() => setCreateTeamOpen(true)}
            className="mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" /> Create Your First Team
          </button>
        </div>
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white dark:bg-[#162033] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-extrabold">Tasks by Status</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Live breakdown across all teams
                </p>
              </div>
              <StatusDonutChart breakdown={data.statusBreakdown} />
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {STATUS_ORDER.map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                  >
                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span className={`dot ${STATUS_META[key].dotClass}`} />
                      {STATUS_META[key].label}
                    </span>
                    <strong className="tabular-nums">
                      {data.statusBreakdown[key] || 0}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-[#162033] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold">Team Workload</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Open vs completed tasks per team &bull; Click a team to
                    inspect
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600 inline-block" />
                    Open
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                    Done
                  </span>
                </div>
              </div>
              <TeamWorkloadBarChart data={data.teamWorkload} />
            </div>
          </div>

          {/* Recent Tasks & Activity Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-[#162033] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-extrabold">Recent Tasks</h3>
                <button
                  type="button"
                  onClick={() => router.push("/dashboard/tasks")}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  View all &rarr;
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recentTasks.length === 0 ? (
                  <p className="p-7 text-center text-xs text-slate-400">
                    No tasks assigned yet.
                  </p>
                ) : (
                  data.recentTasks.map((task) => {
                    const sMeta = STATUS_META[task.status];
                    return (
                      <div
                        key={task.id}
                        onClick={() => setDetailTaskId(task.id)}
                        className="p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`dot shrink-0 ${sMeta.dotClass}`} />
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">
                              {task.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {task.assigneeName || "Unassigned"} &bull; Due{" "}
                              {formatDate(task.dueDate)}
                            </p>
                            <TaskAttachmentBadges task={task} />
                          </div>
                        </div>
                        <span className={`badge shrink-0 ${sMeta.badgeClass}`}>
                          {sMeta.label}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#162033] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-extrabold">
                  Organization Activity
                </h3>
              </div>
              <div className="p-5 space-y-4 max-h-96 overflow-y-auto">
                {data.recentActivity.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-6">
                    Activity will appear here as your team collaborates.
                  </p>
                ) : (
                  data.recentActivity.map((act) => (
                    <div key={act.id} className="flex items-start gap-3">
                      <span className="w-2 h-2 rounded-full bg-indigo-600 mt-1.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                          {act.text}
                        </p>
                        <p className="text-[10.5px] text-slate-400 mt-0.5">
                          {relativeTime(act.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {modals}
    </div>
  );
}