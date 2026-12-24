"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconCopy,
  IconExternalLink,
  IconLink,
  IconLock,
  IconPlus,
  IconTeams,
  IconTrash,
} from "@/components/Icons";
import { CreateTeamModal } from "@/components/teams/CreateTeamModal";
import { InviteLinkModal } from "@/components/teams/InviteLinkModal";
import { ConfirmModal } from "@/components/UI/ConfirmModal";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/UI/ToastProvider";
import { api } from "@/lib/api";
import { getInitials, getInviteUrl, getTeamColor, relativeTime } from "@/lib/utils";
import { Invitation, Team } from "@/types";
export default function TeamsPage() {
  const { isAdmin, orgUsers, refreshOrgUsers, refreshTrigger } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [createdInvites, setCreatedInvites] = useState<Invitation[]>([]);
  const [deleteTeamTarget, setDeleteTeamTarget] = useState<Team | null>(null);
  const [revokeInviteTarget, setRevokeInviteTarget] = useState<Invitation | null>(null);
  const loadData = useCallback(async () => {
    try {
      const [tRes, invRes] = await Promise.all([
        api.getTeams(),
        isAdmin ? api.getInvitations() : Promise.resolve({ invitations: [] }),
        refreshOrgUsers(),
      ]);
      setTeams(tRes.teams);
      setInvitations(invRes.invitations);
    } catch (err) {
      showToast("Error", err instanceof Error ? err.message : "Could not load teams.", "error");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, refreshOrgUsers, showToast]);
  useEffect(() => {
    loadData();
  }, [loadData, refreshTrigger]);
  const handleCopyInvite = async (token: string) => {
    try {
      await navigator.clipboard.writeText(getInviteUrl(token));
      showToast("Link Copied", "Send this link to the member to sign up.", "success");
    } catch {
        showToast("Copy Manually", "Copy the invite link from the table.", "info");
    }
  };
  const handleDeleteTeam = async () => {
    if (!deleteTeamTarget) return;
    try {
      const res = await api.deleteTeam(deleteTeamTarget.id);
      showToast("Team Deleted", res.message, "info");
      setDeleteTeamTarget(null);
      loadData();
    } catch (err) {
      showToast("Delete Failed", err instanceof Error ? err.message : "Error", "error");
    }
  };
  const handleRevokeInvite = async () => {
    if (!revokeInviteTarget) return;
    try {
      const res = await api.revokeInvitation(revokeInviteTarget.id);
      showToast("Invite Revoked", res.message, "info");
      setRevokeInviteTarget(null);
      loadData();
    } catch (err) {
      showToast("Revoke Failed", err instanceof Error ? err.message : "Error", "error");
    }
  };
  const members = orgUsers.filter((u) => u.role === "member");
  if (loading) {
     return (
      <div className="empty-state" style={{ padding: "80px 0" }}>
        <div className="spinner" />
      </div>
    );
  }
  return (
    <div className="page-stack animate-fade-slide">
      <div className="page-head">
        <div>
          <h2 className="page-title">{isAdmin ? `Active Teams (${teams.length})` : "My Teams"}</h2>
          <p className="page-subtitle">
            {isAdmin
              ? "Click any team card to inspect its progress, team members, roles, and assigned tasks."
              : "Click a team to view your teammates, progress, and tasks assigned to you."}
          </p>
        </div>
        {isAdmin ? (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <IconPlus /> Create Team
          </button>
        ) : (
          <span className="badge" style={{ padding: "8px 14px", fontSize: 12, background: "var(--bg-subtle)", borderColor: "var(--border-color)", color: "var(--text-secondary)" }}>
            <IconLock className="icon-xs" /> Read-only member access
          </span>
        )}
      </div>

       {teams.length === 0 ? (
        <div className="card-dashed empty-state">
          <div className="empty-icon-box accent-brand">
            <IconTeams className="icon" />
          </div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            {isAdmin ? "No teams created yet" : "Not assigned to a team yet"}
          </h3>
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)", maxWidth: 380 }}>
            {isAdmin
              ? "Create your first team to invite members by email link, assign roles, and track task delivery."
              : "Your organization admin will add you to a team when ready."}
          </p>
          {isAdmin && (
            <button type="button" className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => setCreateOpen(true)}>
              Create First Team
            </button>
          )}
        </div>
      ) : (
        <div className="teams-grid">
          {teams.map((team) => {
            const color = getTeamColor(team.color);
            const progress = team.progress ?? 0;
            return (
                <div
                key={team.id}
                role="button"
                tabIndex={0}
                className="card team-card"
                onClick={() => router.push(`/dashboard/teams/${team.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/dashboard/teams/${team.id}`);
                  }
                }}
              >
                <div className={`team-card-bar ${color.barClass}`} />
                <div className="team-card-body">
                  <div className="team-card-top">
                    <div className="min-w-0">
                      <h3 className="team-card-name truncate">{team.name}</h3>
                      <p className="team-card-desc line-clamp-2">{team.description}</p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm icon-btn-danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTeamTarget(team);
                        }}
                        title="Delete Team"
                        aria-label={`Delete ${team.name}`}
                      >
                        <IconTrash />
                      </button>
                    )}
                  </div>
                  <div style={{ marginTop: 18 }}>
                    <div className="row-between" style={{ fontSize: 12, marginBottom: 6 }}>
                      <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>
                        {team.completedTaskCount ?? 0}/{team.taskCount ?? 0} tasks done
                      </span>
                      <strong className="tabular-nums">{progress}%</strong>
                    </div>
                    <div className="progress-track">
                      <div className={`progress-fill ${color.barClass}`} style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                  <div className="team-card-foot">
                    <span>View progress, members &amp; tasks</span>
                    <span>&rarr;</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isAdmin && invitations.length > 0 && (
        <div className="card overflow-hidden invite-banner">
          <div className="card-header">
            <div>
              <h3 className="card-title row" style={{ gap: 8 }}>
                <span style={{ color: "#d97706", display: "flex" }}><IconLink /></span>
                Pending Member Invite Links ({invitations.length})
              </h3>
              <p className="card-subtitle">
                Share these links with invited members so they can complete sign-up (Full Name, Password &amp; Confirm Password).
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invited Email</th>
                  <th>Team &amp; Role</th>
                  <th>Sign-Up Link</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((inv) => {
                  const url = getInviteUrl(inv.token);
                  return (
                    <tr key={inv.id}>
                      <td>
                        <p style={{ margin: 0, fontWeight: 700, fontSize: 12.5 }}>{inv.email}</p>
                        <p style={{ margin: "2px 0 0", fontSize: 11, color: "#d97706" }}>
                          Sent {relativeTime(inv.createdAt)}
                        </p>
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <strong>{inv.teamRole}</strong>
                        {inv.teamName && (
                          <span style={{ display: "block", fontSize: 11, color: "var(--text-muted)" }}>
                            {inv.teamName}
                          </span>
                        )}
                      </td>
                      <td style={{ maxWidth: 260 }}>
                        <code className="code-box truncate">{url}</code>
                      </td>
                      <td className="text-right" style={{ whiteSpace: "nowrap" }}>
                        <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                          <button type="button" className="btn btn-outline btn-xs" onClick={() => handleCopyInvite(inv.token)}>
                            <IconCopy className="icon-xs" /> Copy
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => router.push(`/invite/${encodeURIComponent(inv.token)}`)}
                          >
                            <IconExternalLink className="icon-xs" /> Open
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn-sm icon-btn-danger"
                            onClick={() => setRevokeInviteTarget(inv)}
                            title="Revoke Invite"
                            aria-label="Revoke invite"
                          >
                            <IconTrash className="icon-xs" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                 </tbody>
            </table>
          </div>
        </div>
      )}
      {isAdmin && (
        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h3 className="card-title">Active Organization Members</h3>
              <p className="card-subtitle">
                Members who completed sign-up via their invitation link and can access their dashboard.
              </p>
            </div>
          </div>
          {members.length === 0 ? (
            <div className="empty-state">
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)" }}>
                No active members yet. Once an invited member finishes signing up via their link, they will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Primary Role</th>
                    <th>Teams</th>
                    <th className="text-right">Assigned Tasks</th>
                  </tr>
                </thead>
                <tbody>
                     {members.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <span className={`avatar avatar-lg ${m.avatarColor}`}>{getInitials(m.name)}</span>
                          <div className="min-w-0">
                            <p style={{ margin: 0, fontWeight: 700 }}>{m.name}</p>
                            <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)" }}>{m.email}</p>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-secondary)" }}>
                        {m.jobTitle}
                      </td>
                      <td>
                        <div className="row-wrap" style={{ gap: 6 }}>
                          {!m.teams || m.teams.length === 0 ? (
                            <span style={{ fontSize: 12, color: "var(--text-faint)", fontStyle: "italic" }}>Unassigned</span>
                          ) : (
                            m.teams.map((t) => (
                              <span key={t.id} className={`badge ${getTeamColor(t.color).badgeClass}`}>
                                {t.name}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="text-right tabular-nums" style={{ fontWeight: 700 }}>
                        {m.assignedTaskCount ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <CreateTeamModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        existingMembers={orgUsers}
        onCreated={(_team, invites) => {
          loadData();
          if (invites.length > 0) setCreatedInvites(invites);
        }}
      />
      <InviteLinkModal invites={createdInvites} onClose={() => setCreatedInvites([])} />
      <ConfirmModal
        open={!!deleteTeamTarget}
        title="Delete Team"
        message={
          deleteTeamTarget
            ? `Delete "${deleteTeamTarget.name}"? Existing tasks will be kept as unassigned from a team, and pending invites for this team will be removed.`
            : ""
        }
        confirmLabel="Delete Team"
        onCancel={() => setDeleteTeamTarget(null)}
        onConfirm={handleDeleteTeam}
      />

       <ConfirmModal
        open={!!revokeInviteTarget}
        title="Revoke Invitation Link"
        message={
          revokeInviteTarget
            ? `Revoke the pending sign-up link for ${revokeInviteTarget.email}? They will no longer be able to join using that link.`
            : ""
        }
        confirmLabel="Revoke Link"
        onCancel={() => setRevokeInviteTarget(null)}
        onConfirm={handleRevokeInvite}
      />
    </div>
  );
}