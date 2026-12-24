"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconBell,
  IconCalendar,
  IconCheck,
  IconCheckCircle,
  IconClock,
  IconPlus,
  IconSparkles,
  IconTasks,
  IconTeams,
  IconUserPlus,
} from "@/components/Icons";
import { KpiCard } from "@/components/UI/KpiCard";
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
  const { user, orgUsers, refreshNotifications, refreshOrgUsers, refreshTrigger, triggerRefresh } = useAuth();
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
      showToast("Error", err instanceof Error ? err.message : "Could not load overview.", "error");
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
      showToast("Update Failed", err instanceof Error ? err.message : "Error", "error");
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
    }
    catch (err) {
      showToast("Delete Failed", err instanceof Error ? err.message : "Error", "error");
    }
  };
  if (loading || !data || !user) {
    return (
      <div className="empty-state" style={{ padding: "80px 0" }}>
        <div className="spinner" />
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)" }}>Loading overview...</p>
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
      <InviteLinkModal invites={createdInvites} onClose={() => setCreatedInvites([])} />

        <ConfirmModal
        open={!!deleteTarget}
        title="Delete Task"
        message={deleteTarget ? `Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.` : ""}
        confirmLabel="Delete Task"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteTask}
      />
    </>
  );
  // MEMBER DASHBOARD
  if (data.role === "member") {
    return (
      <div className="page-stack animate-fade-slide">
        <div className="hero-banner hero-member">
          <div>
            <span className="hero-eyebrow">Member Dashboard</span>
            <h2>Hello, {user.name}</h2>
            <p>View your assigned tasks below and update their status whenever you make progress or finish.</p>
          </div>
          <button type="button" className="btn btn-glass" onClick={() => router.push("/dashboard/notifications")}>
            <IconBell className="icon-sm" />
            {data.kpis.unreadNotifications > 0
              ? `${data.kpis.unreadNotifications} Unread Alert${data.kpis.unreadNotifications > 1 ? "s" : ""}`
              : "All Caught Up"}
          </button>
        </div>

         {data.latestUnreadNotification && (
          <div className="card" style={{ padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap", background: "var(--brand-50)", borderColor: "var(--brand-200)" }}>
            <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
              <span className="toast-icon" style={{ width: 38, height: 38, background: "var(--brand-600)", color: "#fff" }}>
                <IconBell className="icon-sm" />
              </span>
              <div>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: "#0f172a" }}>
                  {data.latestUnreadNotification.title}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#334155" }}>
                  {data.latestUnreadNotification.message}
                </p>
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => router.push("/dashboard/notifications")}>
              View Notifications
            </button>
          </div>
        )}

         <div className="kpi-grid">
          <KpiCard
            label="Assigned to Me"
            value={data.kpis.totalTasks}
            sub="Total active & finished"
            hint="View my tasks"
            accentClass="accent-brand"
            icon={<IconTasks />}
            onClick={() => router.push("/dashboard/tasks")}
          />
          <KpiCard
            label="To Do"
            value={data.kpis.todoCount}
            sub="Waiting to start"
            hint="View to do"
            accentClass="accent-slate"
            icon={<IconClock className="icon" />}
            onClick={() => router.push("/dashboard/tasks?status=todo")}
          />
          <KpiCard
            label="In Progress / Review"
            value={data.kpis.activeCount}
            sub="Currently underway"
            hint="View active"
            accentClass="accent-blue"
            icon={<IconSparkles className="icon" />}
            onClick={() => router.push("/dashboard/tasks?status=active")}
          />
           <KpiCard
            label="Completed"
            value={data.kpis.completedCount}
            sub={`${data.kpis.teamsJoined} team${data.kpis.teamsJoined === 1 ? "" : "s"} joined`}
            hint="View completed"
            accentClass="accent-emerald"
            icon={<IconCheckCircle />}
            onClick={() => router.push("/dashboard/tasks?status=completed")}
          />
        </div>
        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h3 className="card-title">My Tasks</h3>
              <p className="card-subtitle">Change status directly using the dropdown or move cards in the board view.</p>
            </div>
            <button type="button" className="btn-link" onClick={() => router.push("/dashboard/tasks?mode=board")}>
              Open Board View &rarr;
            </button>
          </div>
          {data.myTasks.length === 0 ? (
            <div className="empty-state">
              <p style={{ margin: 0, fontWeight: 700, fontSize: 14 }}>No tasks assigned to you yet.</p>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-muted)" }}>
                When your admin assigns a task, you will receive an instant notification here.
              </p>
            </div>
             ) : (
            <div className="list-divide">
              {data.myTasks.map((task) => {
                const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                const overdue = isOverdue(task);
                return (
                  <div key={task.id} className="list-row" style={{ flexWrap: "wrap" }}>
                    <div className="min-w-0" style={{ cursor: "pointer", minWidth: 220 }} onClick={() => setDetailTaskId(task.id)}>
                      <div className="row-wrap" style={{ marginBottom: 6, gap: 6 }}>
                        <span className={`badge badge-upper ${pMeta.badgeClass}`}>{pMeta.label}</span>
                        {task.teamName && (
                          <span className={`badge ${getTeamColor(task.teamColor).badgeClass}`}>{task.teamName}</span>
                        )}
                        {overdue && <span className="badge badge-overdue">Overdue</span>}
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 14,
                          fontWeight: 700,
                          textDecoration: task.status === "completed" ? "line-through" : undefined,
                          opacity: task.status === "completed" ? 0.6 : 1,
                        }}
                      >
                        {task.title}
                      </p>
                      <p className="line-clamp-2" style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
                         {task.description}
                      </p>
                      <TaskAttachmentBadges task={task} />
                      <p className="row" style={{ margin: "6px 0 0", fontSize: 11.5, color: overdue ? "#e11d48" : "var(--text-faint)", gap: 5 }}>
                        <IconCalendar /> Due {formatDate(task.dueDate)}
                      </p>
                    </div>
                    <div className="row flex-shrink-0">
                      <select
                        className="select select-sm"
                        style={{ fontWeight: 600 }}
                        value={task.status}
                        onChange={(e) => handleStatusChange(task.id, e.target.value as TaskStatus)}
                      >
                        {STATUS_ORDER.map((s) => (
                          <option key={s} value={s}>{STATUS_META[s].label}</option>
                        ))}
                      </select>
                      {task.status !== "completed" ? (
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          onClick={() => handleStatusChange(task.id, "completed")}
                        >
                          <IconCheck /> Finish
                        </button>
                      ) : (
                        <span className="badge badge-status-completed" style={{ padding: "6px 11px", fontSize: 12 }}>
                          <IconCheck /> Done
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
  // ADMIN DASHBOARD
  const isEmptyOrg =
    data.kpis.activeTeams === 0 &&
    data.kpis.teamMembers === 0 &&
    data.kpis.pendingInvites === 0 &&
    data.kpis.totalTasks === 0;
  return (
    <div className="page-stack animate-fade-slide">
      <div className="hero-banner hero-admin">
        <div>
          <span className="hero-eyebrow">Admin Command Center</span>
          <h2>{user.orgName || "Organization"} Overview</h2>
          <p>Monitor team workload, invite members via link, assign work, and track delivery in real time.</p>
        </div>
        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-glass"
            onClick={() => {
              refreshOrgUsers();
              setCreateTeamOpen(true);
            }}
          >
            <IconPlus /> Create Team
          </button>
          <button type="button" className="btn btn-white" onClick={openAssignModal}>
            <IconTasks className="icon-sm" /> Assign Task
          </button>
        </div>
      </div>
       <div className="kpi-grid">
        <KpiCard
          label="Total Tasks"
          value={data.kpis.totalTasks}
          sub={`${data.kpis.inProgressCount} currently in progress`}
          hint="View all tasks"
          accentClass="accent-brand"
          icon={<IconTasks />}
          onClick={() => router.push("/dashboard/tasks")}
        />
        <KpiCard
          label="Active Teams"
          value={data.kpis.activeTeams}
          sub={data.kpis.activeTeams === 1 ? "1 department" : `${data.kpis.activeTeams} departments`}
          hint="View active teams"
          accentClass="accent-emerald"
          icon={<IconTeams />}
          onClick={() => router.push("/dashboard/teams")}
        />
        <KpiCard
          label="Team Members"
          value={data.kpis.teamMembers}
          sub={
            data.kpis.pendingInvites > 0
              ? `${data.kpis.pendingInvites} pending invite${data.kpis.pendingInvites > 1 ? "s" : ""}`
              : "Across all roles"
          }
          hint="Manage members"
          accentClass="accent-violet"
          icon={<IconUserPlus className="icon" />}
          onClick={() => router.push("/dashboard/teams")}
        />

         <KpiCard
          label="Completion Rate"
          value={`${data.kpis.completionRate}%`}
          sub={`${data.kpis.completedCount} of ${data.kpis.totalTasks} tasks done`}
          hint="View completed"
          accentClass="accent-amber"
          icon={<IconCheckCircle />}
          onClick={() => router.push("/dashboard/tasks?status=completed")}
        />
      </div>
      {isEmptyOrg ? (
        <div className="card-dashed empty-state">
          <div className="empty-icon-box accent-brand">
            <IconSparkles className="icon" />
          </div>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Your organization is ready!</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)", maxWidth: 420 }}>
            Create your first team, invite members by email link, assign roles, and start tracking tasks.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 10 }}
            onClick={() => setCreateTeamOpen(true)}
          >
            <IconPlus /> Create Your First Team
          </button>
        </div>
        ) : (
        <>
          <div className="grid-12">
            <div className="card col-5 card-body" style={{ display: "flex", flexDirection: "column" }}>
              <div>
                <h3 className="card-title">Tasks by Status</h3>
                <p className="card-subtitle">Live breakdown across all teams</p>
              </div>
              <StatusDonutChart breakdown={data.statusBreakdown} />
              <div className="legend-grid">
                {STATUS_ORDER.map((key) => (
                  <div key={key} className="legend-item">
                    <span className="legend-left">
                      <span className={`dot ${STATUS_META[key].dotClass}`} />
                      {STATUS_META[key].label}
                    </span>
                    <strong className="tabular-nums">{data.statusBreakdown[key] || 0}</strong>
                  </div>
                ))}
              </div>
            </div>

             <div className="card col-7 card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="row-between" style={{ flexWrap: "wrap" }}>
                <div>
                  <h3 className="card-title">Team Workload</h3>
                  <p className="card-subtitle">Open vs completed tasks per team &bull; Click a team to inspect</p>
                </div>
                <div className="row" style={{ fontSize: 11.5, color: "var(--text-muted)", gap: 12 }}>
                  <span className="row" style={{ gap: 5 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--brand-600)", display: "inline-block" }} />
                    Open
                  </span>
                  <span className="row" style={{ gap: 5 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--emerald-500)", display: "inline-block" }} />
                    Done
                  </span>
                </div>
              </div>
              <TeamWorkloadBarChart data={data.teamWorkload} />
            </div>
          </div>
          <div className="grid-12">
            <div className="card col-7 overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Recent Tasks</h3>
                <button type="button" className="btn-link" onClick={() => router.push("/dashboard/tasks")}>
                  View all &rarr;
                </button>
              </div>
               <div className="list-divide">
                {data.recentTasks.length === 0 ? (
                  <p style={{ margin: 0, padding: 28, textAlign: "center", color: "var(--text-faint)", fontSize: 13 }}>
                    No tasks assigned yet.
                  </p>
                ) : (
                  data.recentTasks.map((task) => {
                    const sMeta = STATUS_META[task.status];
                    return (
                      <div
                        key={task.id}
                        className="list-row list-row-clickable"
                        onClick={() => setDetailTaskId(task.id)}
                      >
                        <div className="row min-w-0" style={{ gap: 12 }}>
                          <span className={`dot ${sMeta.dotClass}`} />
                          <div className="min-w-0">
                            <p className="truncate" style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>
                              {task.title}
                            </p>
                            <p className="truncate" style={{ margin: "2px 0 0", fontSize: 12, color: "var(--text-muted)" }}>
                              {task.assigneeName || "Unassigned"} &bull; Due {formatDate(task.dueDate)}
                            </p>
                            <TaskAttachmentBadges task={task} />
                          </div>
                        </div>
                        <span className={`badge ${sMeta.badgeClass}`}>{sMeta.label}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

             <div className="card col-5 overflow-hidden">
              <div className="card-header">
                <h3 className="card-title">Organization Activity</h3>
              </div>
              <div className="activity-list">
                {data.recentActivity.length === 0 ? (
                  <p style={{ margin: 0, textAlign: "center", fontSize: 12.5, color: "var(--text-faint)" }}>
                    Activity will appear here as your team collaborates.
                  </p>
                ) : (
                  data.recentActivity.map((act) => (
                    <div key={act.id} className="activity-item">
                      <span className="dot-sm dot-brand" style={{ marginTop: 6 }} />
                      <div className="min-w-0">
                        <p className="activity-text">{act.text}</p>
                        <p className="activity-time">{relativeTime(act.createdAt)}</p>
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