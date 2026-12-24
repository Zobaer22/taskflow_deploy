"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  IconCalendar,
  IconCheckCircle,
  IconChevronLeft,
  IconClock,
  IconClose,
  IconCopy,
  IconEdit,
  IconExternalLink,
  IconLock,
  IconMail,
  IconPlus,
  IconTasks,
  IconTeams,
  IconTrash,
  IconUserPlus,
} from "@/components/Icons";
import { KpiCard } from "@/components/UI/KpiCard";
import { ConfirmModal } from "@/components/UI/ConfirmModal";
import { AddMemberModal } from "@/components/teams/AddMemberModal";
import { InviteLinkModal } from "@/components/teams/InviteLinkModal";
import { TaskDetailModal } from "@/components/task/TaskDetailModal";
import { TaskEditorModal } from "@/components/task/TaskEditorModal";
import { TaskAttachmentBadges } from "@/components/task/TaskAttachmentBadges";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/UI/ToastProvider";
import { api } from "@/lib/api";
import { PRIORITY_META, STATUS_META, STATUS_ORDER } from "@/lib/constants";
import { formatDate, getInitials, getInviteUrl, getTeamColor, isOverdue } from "@/lib/utils";
import { Invitation, Task, TaskStatus, Team, TeamDetail } from "@/types";
export default function TeamDetailPage() {
  const params = useParams<{ teamId: string }>();
  const teamId = params?.teamId || "";
  const router = useRouter();
  const { isAdmin, user, orgUsers, refreshOrgUsers, refreshNotifications, refreshTrigger } = useAuth();
  const { showToast } = useToast();
  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [allTeams, setAllTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [createdInvites, setCreatedInvites] = useState<Invitation[]>([]);
  const [confirmDeleteTeam, setConfirmDeleteTeam] = useState(false);
  const [removeMemberTarget, setRemoveMemberTarget] = useState<{ userId: string; name: string } | null>(null);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<Task | null>(null);
  const [revokeInviteTarget, setRevokeInviteTarget] = useState<Invitation | null>(null);

  const loadTeam = useCallback(async () => {
    if (!teamId) return;
    try {
      const [detailRes, teamsRes] = await Promise.all([
        api.getTeamDetail(teamId),
        api.getTeams(),
        refreshOrgUsers(),
      ]);
      setTeam(detailRes.team);
      setAllTeams(teamsRes.teams);
    } catch (err) {
      showToast("Access Error", err instanceof Error ? err.message : "Could not load team.", "error");
      router.push("/dashboard/teams");
    } finally {
      setLoading(false);
    }
  }, [teamId, refreshOrgUsers, router, showToast]);
  useEffect(() => {
    loadTeam();
  }, [loadTeam, refreshTrigger]);
  const handleStatusChange = async (taskId: string, nextStatus: TaskStatus) => {
    try {
      const res = await api.updateTaskStatus(taskId, nextStatus);
      showToast("Status Updated", res.message, "success");
      loadTeam();
      refreshNotifications();
    } catch (err) {
      showToast("Update Failed", err instanceof Error ? err.message : "Error", "error");
    }
  };

  if (loading || !team) {
    return (
      <div className="empty-state" style={{ padding: "80px 0" }}>
        <div className="spinner" />
      </div>
    );
  }
  const color = getTeamColor(team.color);
  const { stats } = team;
  const availableMembers = orgUsers.filter(
    (u) => u.role === "member" && !team.members.some((tm) => tm.userId === u.id)
  );
  const filteredTasks =
    statusFilter === "all" ? team.tasks : team.tasks.filter((t) => t.status === statusFilter);
  const counts = {
    all: team.tasks.length,
    todo: team.tasks.filter((t) => t.status === "todo").length,
    in_progress: team.tasks.filter((t) => t.status === "in_progress").length,
    in_review: team.tasks.filter((t) => t.status === "in_review").length,
    completed: team.tasks.filter((t) => t.status === "completed").length,
  };

  return (
    <div className="page-stack animate-fade-slide">
      <div className="row-between" style={{ flexWrap: "wrap" }}>
        <div className="row" style={{ gap: 10 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => router.push("/dashboard/teams")}>
            <IconChevronLeft className="icon-xs" /> Active Teams
          </button>
          <span style={{ fontSize: 12.5, color: "var(--text-faint)" }}>
            / <strong style={{ color: "var(--text-primary)" }}>{team.name}</strong>
          </span>
        </div>
        {isAdmin ? (
          <div className="row-wrap">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setAddMemberOpen(true)}>
              <IconUserPlus className="icon-xs" /> Add / Invite Member
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setAssignOpen(true)}>
              <IconPlus className="icon-xs" /> Assign Task
            </button>
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setConfirmDeleteTeam(true)}>
              <IconTrash className="icon-xs" /> Delete
            </button>
          </div>
        ) : (
          <span className="badge" style={{ padding: "6px 12px", fontSize: 12, background: "var(--bg-subtle)", borderColor: "var(--border-color)", color: "var(--text-secondary)" }}>
            <IconLock className="icon-xs" /> Scoped Member View
          </span>
        )}
      </div>

      {/* Team Header & Progress Banner */}
      <div className="card overflow-hidden">
        <div className={`team-card-bar ${color.barClass}`} style={{ height: 8 }} />
        <div className="card-body stack-md">
          <div className="row-between" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
            <div style={{ maxWidth: 640 }}>
              <div className="row-wrap" style={{ marginBottom: 8 }}>
                <span className={`badge badge-upper ${color.badgeClass}`}>Active Team</span>
                {stats.overdue > 0 && <span className="badge badge-overdue">{stats.overdue} Overdue</span>}
              </div>
              <h2 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em" }}>{team.name}</h2>
              <p style={{ margin: "6px 0 0", fontSize: 13.5, color: "var(--text-muted)", lineHeight: 1.55 }}>
                {team.description}
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <span className="label-upper">Overall Progress</span>
              <p className="tabular-nums" style={{ margin: "2px 0 0", fontSize: 36, fontWeight: 800, lineHeight: 1.05 }}>
                {stats.progress}%
              </p>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {stats.completed} of {stats.total} tasks completed
              </span>
            </div>
          </div>
          <div className="stack-sm">
            <div className="progress-track progress-track-lg">
              {stats.total > 0 && (
                <>
                 <div style={{ width: `${(stats.completed / stats.total) * 100}%`, background: "#10b981" }} />
                  <div style={{ width: `${(stats.in_review / stats.total) * 100}%`, background: "#f59e0b" }} />
                  <div style={{ width: `${(stats.in_progress / stats.total) * 100}%`, background: "#3b82f6" }} />
                </>
              )}
            </div>
            <div className="row-wrap" style={{ gap: 18, fontSize: 12.5, color: "var(--text-secondary)" }}>
              <span className="row" style={{ gap: 6 }}><span className="dot dot-slate" />To Do: <strong>{stats.todo}</strong></span>
              <span className="row" style={{ gap: 6 }}><span className="dot dot-blue" />In Progress: <strong>{stats.in_progress}</strong></span>
              <span className="row" style={{ gap: 6 }}><span className="dot dot-amber" />In Review: <strong>{stats.in_review}</strong></span>
              <span className="row" style={{ gap: 6 }}><span className="dot dot-emerald" />Completed: <strong>{stats.completed}</strong></span>
            </div>
          </div>
        </div>
      </div>
      <div className="kpi-grid">
        <KpiCard label="Team Tasks" value={stats.total} sub={`${stats.in_progress + stats.in_review} actively underway`} accentClass="accent-brand" icon={<IconTasks />} />
        <KpiCard label="Completed" value={stats.completed} sub={`${stats.progress}% completion rate`} accentClass="accent-emerald" icon={<IconCheckCircle />} />
        <KpiCard
          label="Team Members"
          value={team.members.length}
          sub={team.pendingInvites.length > 0 ? `+${team.pendingInvites.length} pending invite${team.pendingInvites.length > 1 ? "s" : ""}` : "Active contributors"}
          accentClass="accent-violet"
          icon={<IconTeams />}
        />
        <KpiCard label="Pending / Review" value={stats.todo + stats.in_review} sub={`${stats.todo} to do • ${stats.in_review} in review`} accentClass="accent-amber" icon={<IconClock className="icon" />} />
      </div>
      <div className="grid-12" style={{ alignItems: "start" }}>
        {/* Members Column */}
        <div className="card col-5 overflow-hidden">
          <div className="card-header">
            <div>
              <h3 className="card-title">Team Members ({team.members.length})</h3>
              <p className="card-subtitle">Roles &amp; task progress in {team.name}</p>
            </div>
            {isAdmin && (
              <button type="button" className="btn-link row" style={{ gap: 4 }} onClick={() => setAddMemberOpen(true)}>
                <IconPlus className="icon-xs" /> Invite
              </button>
            )}
             </div>
          <div className="card-body stack-md" style={{ padding: 16 }}>
            {team.members.length === 0 && team.pendingInvites.length === 0 && (
              <div className="empty-state" style={{ padding: "24px 8px" }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>No members in this team yet.</p>
                <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)" }}>
                  {isAdmin ? "Click Add / Invite Member to send a sign-up link by email." : "Admin will add teammates soon."}
                </p>
              </div>
            )}
            {team.members.map((m) => {
              const showStats = isAdmin || m.userId === user?.id;
              return (
                <div key={m.userId} className="team-detail-member-card">
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div className="row min-w-0" style={{ gap: 10 }}>
                      <span className={`avatar avatar-xl ${m.avatarColor}`}>{getInitials(m.name)}</span>
                      <div className="min-w-0">
                        <p className="truncate" style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>{m.name}</p>
                        <p className="truncate" style={{ margin: 0, fontSize: 11.5, color: "var(--text-muted)" }}>{m.email}</p>
                      </div>
                    </div>
                    <div className="row" style={{ gap: 4, flexShrink: 0 }}>
                          <span className="badge badge-team-indigo">{m.teamRole}</span>
                      {isAdmin && (
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm icon-btn-danger"
                          onClick={() => setRemoveMemberTarget({ userId: m.userId, name: m.name })}
                          title="Remove from team"
                          aria-label={`Remove ${m.name}`}
                        >
                          <IconClose className="icon-xs" />
                        </button>
                      )}
                    </div>
                  </div>
                  {showStats && (
                    <div>
                      <div className="row-between" style={{ fontSize: 11.5, marginBottom: 4 }}>
                        <span style={{ color: "var(--text-muted)" }}>
                          {(m.taskCount ?? 0) === 0
                            ? "No tasks assigned yet"
                            : `${m.completedTaskCount ?? 0}/${m.taskCount ?? 0} tasks done`}
                        </span>
                        {(m.taskCount ?? 0) > 0 && <strong className="tabular-nums">{m.progress ?? 0}%</strong>}
                      </div>
                      <div className="progress-track progress-track-sm">
                        <div
                          className={`progress-fill ${(m.progress ?? 0) === 100 && (m.taskCount ?? 0) > 0 ? "bar-emerald" : color.barClass}`}
                          style={{ width: `${m.progress ?? 0}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
               })}
            {isAdmin && team.pendingInvites.length > 0 && (
              <div className="stack-sm divider-top">
                <span className="label-upper" style={{ color: "#d97706" }}>
                  Pending Invite Links ({team.pendingInvites.length})
                </span>
                {team.pendingInvites.map((inv) => (
                  <div key={inv.id} className="team-detail-invite-card">
                    <div className="row min-w-0" style={{ gap: 9 }}>
                      <span className="avatar avatar-lg" style={{ background: "#fde68a", color: "#92400e" }}>
                        <IconMail className="icon-xs" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate" style={{ margin: 0, fontSize: 12.5, fontWeight: 700 }}>{inv.email}</p>
                        <p className="truncate" style={{ margin: 0, fontSize: 10.5, color: "#b45309" }}>
                          {inv.teamRole} &bull; Awaiting sign-up
                        </p>
                      </div>
                    </div>
                    <div className="row" style={{ gap: 2, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        title="Copy invite link"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(getInviteUrl(inv.token));
                            showToast("Link Copied", "Send this link to the invited member.", "success");
                          } catch {
                            showToast("Copy Failed", "Select and copy the link manually.", "info");
                          }
                        }}
                      >
                         <IconCopy className="icon-xs" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm icon-btn-brand"
                        title="Open invite link"
                        onClick={() => router.push(`/invite/${encodeURIComponent(inv.token)}`)}
                      >
                        <IconExternalLink className="icon-xs" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm icon-btn-danger"
                        title="Revoke invite"
                        onClick={() => setRevokeInviteTarget(inv)}
                      >
                        <IconClose className="icon-xs" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        {/* Team Tasks Column */}
        <div className="card col-7 overflow-hidden">
          <div className="card-header" style={{ flexDirection: "column", alignItems: "stretch", gap: 12 }}>
            <div className="row-between">
              <div>
                <h3 className="card-title">
                  {isAdmin ? "Team Tasks" : "My Tasks in This Team"} ({team.tasks.length})
                   </h3>
                <p className="card-subtitle">Click any task to inspect details or change its status right here.</p>
              </div>
              {isAdmin && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setAssignOpen(true)}>
                  <IconPlus className="icon-xs" /> Assign Task
                </button>
              )}
            </div>
            <div className="pill-row">
              {(["all", ...STATUS_ORDER] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`pill-btn ${statusFilter === key ? "active" : ""}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {key === "all" ? "All" : STATUS_META[key].label}{" "}
                  <span style={{ opacity: 0.7 }}>{counts[key]}</span>
                </button>
              ))}
            </div>
          </div>
          {filteredTasks.length === 0 ? (
            <div className="empty-state">
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>
                {team.tasks.length === 0 ? "No tasks assigned to this team yet." : "No tasks match this status filter."}
              </p>
              {isAdmin && team.tasks.length === 0 && (
                <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 8 }} onClick={() => setAssignOpen(true)}>
                  <IconPlus className="icon-xs" /> Assign First Task
                </button>
              )}
            </div>
             ) : (
            <div className="list-divide">
              {filteredTasks.map((task) => {
                const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                const overdue = isOverdue(task);
                return (
                  <div key={task.id} className="list-row" style={{ flexWrap: "wrap" }}>
                    <div className="min-w-0" style={{ cursor: "pointer", minWidth: 200 }} onClick={() => setDetailTaskId(task.id)}>
                      <div className="row-wrap" style={{ marginBottom: 5, gap: 6 }}>
                        <span className={`badge badge-upper ${pMeta.badgeClass}`}>{pMeta.label}</span>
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
                      <p className="line-clamp-2" style={{ margin: "3px 0 0", fontSize: 12, color: "var(--text-muted)" }}>
                        {task.description}
                      </p>
                      <TaskAttachmentBadges task={task} />
                      <div className="row-wrap" style={{ marginTop: 8, gap: 12, fontSize: 11.5, color: "var(--text-muted)" }}>
                        <span className="row" style={{ gap: 6 }}>
                          <span className={`avatar avatar-xs ${task.assigneeAvatarColor || "avatar-slate"}`}>
                            {getInitials(task.assigneeName)}
                          </span>
                          <strong>{task.assigneeName || "Unassigned"}</strong>
                           </span>
                        <span className="row" style={{ gap: 4, color: overdue ? "#e11d48" : undefined }}>
                          <IconCalendar /> {formatDate(task.dueDate)}
                        </span>
                      </div>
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
                      {isAdmin && (
                        <>
                          <button type="button" className="icon-btn icon-btn-sm icon-btn-brand" onClick={() => setEditingTask(task)} title="Edit task">
                            <IconEdit />
                          </button>
                          <button type="button" className="icon-btn icon-btn-sm icon-btn-danger" onClick={() => setDeleteTaskTarget(task)} title="Delete task">
                            <IconTrash />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

       <AddMemberModal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        teamId={team.id}
        teamName={team.name}
        availableMembers={availableMembers}
        onMemberAdded={loadTeam}
        onInviteCreated={(inv) => {
          loadTeam();
          setCreatedInvites([inv]);
        }}
      />
      <InviteLinkModal invites={createdInvites} onClose={() => setCreatedInvites([])} />
      <TaskEditorModal
        open={assignOpen || !!editingTask}
        mode={editingTask ? "edit" : "create"}
        task={editingTask}
        preselectedTeamId={team.id}
        users={orgUsers}
        teams={allTeams}
        onClose={() => {
          setAssignOpen(false);
          setEditingTask(null);
        }}
        onSaved={() => {
          loadTeam();
          refreshNotifications();
        }}
      />
      <TaskDetailModal
        taskId={detailTaskId}
        isAdmin={isAdmin}
        onClose={() => setDetailTaskId(null)}
        onStatusChanged={() => {
          loadTeam();
          refreshNotifications();
        }}
        onEdit={(task) => {
          setDetailTaskId(null);
          setEditingTask(task);
        }}
        onDelete={(task) => setDeleteTaskTarget(task)}
      />

       <ConfirmModal
        open={confirmDeleteTeam}
        title="Delete Team"
        message={`Delete "${team.name}"? Existing tasks will be kept as unassigned from a team, and pending invites will be removed.`}
        confirmLabel="Delete Team"
        onCancel={() => setConfirmDeleteTeam(false)}
        onConfirm={async () => {
          try {
            const res = await api.deleteTeam(team.id);
            showToast("Team Deleted", res.message, "info");
            router.push("/dashboard/teams");
          } catch (err) {
            showToast("Delete Failed", err instanceof Error ? err.message : "Error", "error");
          }
        }}
      />
      <ConfirmModal
        open={!!removeMemberTarget}
        title="Remove Member from Team"
        message={removeMemberTarget ? `Remove ${removeMemberTarget.name} from "${team.name}"?` : ""}
        confirmLabel="Remove Member"
        onCancel={() => setRemoveMemberTarget(null)}
        onConfirm={async () => {
          if (!removeMemberTarget) return;
          try {
            const res = await api.removeMemberFromTeam(team.id, removeMemberTarget.userId);
            showToast("Member Removed", res.message, "info");
            setRemoveMemberTarget(null);
            loadTeam();
          } catch (err) {
            showToast("Failed", err instanceof Error ? err.message : "Error", "error");
          }
        }}
      />

       <ConfirmModal
        open={!!deleteTaskTarget}
        title="Delete Task"
        message={deleteTaskTarget ? `Are you sure you want to delete "${deleteTaskTarget.title}"?` : ""}
        confirmLabel="Delete Task"
        onCancel={() => setDeleteTaskTarget(null)}
        onConfirm={async () => {
          if (!deleteTaskTarget) return;
          try {
            const res = await api.deleteTask(deleteTaskTarget.id);
            showToast("Task Deleted", res.message, "info");
            setDeleteTaskTarget(null);
            setDetailTaskId(null);
            loadTeam();
          } catch (err) {
            showToast("Delete Failed", err instanceof Error ? err.message : "Error", "error");
          }
        }}
      />
      <ConfirmModal
        open={!!revokeInviteTarget}
        title="Revoke Invitation Link"
        message={revokeInviteTarget ? `Revoke the pending sign-up link for ${revokeInviteTarget.email}?` : ""}
        confirmLabel="Revoke Link"
        onCancel={() => setRevokeInviteTarget(null)}
        onConfirm={async () => {
          if (!revokeInviteTarget) return;
          try {
            const res = await api.revokeInvitation(revokeInviteTarget.id);
            showToast("Invite Revoked", res.message, "info");
            setRevokeInviteTarget(null);
            loadTeam();
          } catch (err) {
            showToast("Revoke Failed", err instanceof Error ? err.message : "Error", "error");
          }
        }}
      />
    </div>
  );
}