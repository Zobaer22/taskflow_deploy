"use client";
import React, { useState } from "react";
import { Modal } from "@/components/UI/Modal";
import { IconClose, IconPlus } from "@/components/Icons";
import { TEAM_COLORS } from "@/lib/constants";
import { getInitials } from "@/lib/utils";
import { api } from "@/lib/api";
import { Invitation, Team, TeamColorId, User } from "@/types";
import { useToast } from "@/components/UI/ToastProvider";
interface CreateTeamModalProps {
  open: boolean;
  onClose: () => void;
  existingMembers: User[];
  onCreated: (team: Team, invites: Invitation[]) => void;
}
export function CreateTeamModal({
  open,
  onClose,
  existingMembers,
  onCreated,
}: CreateTeamModalProps) {
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<TeamColorId>("indigo");
  const [selectedExisting, setSelectedExisting] = useState<Record<string, { checked: boolean; role: string }>>({});
  const [inviteRows, setInviteRows] = useState<Array<{ key: string; email: string; teamRole: string }>>([
    { key: "row_1", email: "", teamRole: "" },
  ]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const memberAccounts = existingMembers.filter((u) => u.role === "member");
  const reset = () => {
    setName("");
    setDescription("");
    setColor("indigo");
    setSelectedExisting({});
    setInviteRows([{ key: "row_1", email: "", teamRole: "" }]);
    setError("");
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter a team name.");
      return;
    }
    const validInvites = [];
    for (const row of inviteRows) {
      const em = row.email.trim().toLowerCase();
      if (!em) continue;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        setError(`Please enter a valid email address: "${em}".`);
        return;
      }
      validInvites.push({ email: em, teamRole: row.teamRole.trim() || "Team Member" });
    }
    const existingAssignments = Object.entries(selectedExisting)
      .filter(([, val]) => val.checked)
      .map(([userId, val]) => ({
        userId,
        teamRole: val.role.trim() || "Team Member",
      }));
    setSubmitting(true);
    try {
      const res = await api.createTeam({
        name: name.trim(),
        description: description.trim(),
        color,
        existingMembers: existingAssignments,
        invites: validInvites,
      });
      showToast("Team Created", `"${res.team.name}" is now active.`, "success");
      reset();
      onClose();
      onCreated(res.team, res.createdInvites);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create team.");
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} size="xl">
      <div className="modal-head">
        <div>
          <h3 className="card-title">Create New Team</h3>
          <p className="card-subtitle">
            Assign existing members or invite new members by email link (no full name needed).
          </p>
        </div>
        <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
          <IconClose className="icon-sm" />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="modal-body">
        {error && <div className="alert-error">{error}</div>}
        <div className="field">
          <label htmlFor="team-name-input" className="label">Team Name *</label>
          <input
            id="team-name-input"
            className="input"
            placeholder="e.g., Marketing & Growth"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
         <div className="field">
          <label htmlFor="team-desc-input" className="label">Description</label>
          <textarea
            id="team-desc-input"
            rows={2}
            className="textarea"
            placeholder="What does this team own?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="field">
          <span className="label">Team Accent Color</span>
          <div className="swatch-row">
            {TEAM_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                aria-label={c.label}
                className={`swatch ${c.barClass} ${color === c.id ? "selected" : ""}`}
                onClick={() => setColor(c.id)}
              />
            ))}
          </div>
        </div>
        {memberAccounts.length > 0 && (
          <div className="stack-sm divider-top">
            <span className="label-upper">Add Existing Members</span>
            <div className="stack-sm" style={{ maxHeight: 165, overflowY: "auto" }}>
              {memberAccounts.map((m) => {
                const entry = selectedExisting[m.id] || { checked: false, role: m.jobTitle || "" };
                return (
                    <div
                    key={m.id}
                    className="row-wrap"
                    style={{
                      justifyContent: "space-between",
                      padding: 10,
                      borderRadius: 12,
                      background: "var(--bg-subtle-2)",
                      border: "1px solid var(--border-color)",
                    }}
                  >
                    <label className="row min-w-0" style={{ cursor: "pointer", gap: 10 }}>
                      <input
                        type="checkbox"
                        checked={entry.checked}
                        onChange={(e) =>
                          setSelectedExisting((prev) => ({
                            ...prev,
                            [m.id]: { ...entry, checked: e.target.checked },
                          }))
                        }
                      />
                      <span className={`avatar avatar-md ${m.avatarColor}`}>{getInitials(m.name)}</span>
                      <span className="min-w-0">
                        <span className="truncate" style={{ display: "block", fontSize: 12.5, fontWeight: 700 }}>
                          {m.name}
                        </span>
                        <span className="truncate" style={{ display: "block", fontSize: 11, color: "var(--text-muted)" }}>
                          {m.email}
                        </span>
                      </span>
                    </label>
                    <input
                      type="text"
                      className="input input-sm"
                      style={{ width: 170 }}
                      placeholder="Team role"
                      value={entry.role}
                      onChange={(e) =>
                        setSelectedExisting((prev) => ({
                          ...prev,
                          [m.id]: { ...entry, role: e.target.value },
                        }))
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="stack-sm divider-top">
          <div className="row-between">
            <div>
              <span className="label-upper" style={{ display: "block" }}>Invite by Email (Generates Sign-Up Link)</span>
              <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                No full name required — members enter it when opening their invite link.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-soft-brand btn-xs"
              onClick={() =>
                setInviteRows((prev) => [...prev, { key: `row_${Date.now()}`, email: "", teamRole: "" }])
              }
            >
              <IconPlus className="icon-xs" /> Row
            </button>
          </div>
          {inviteRows.map((row) => (
            <div key={row.key} className="row" style={{ gap: 8 }}>
              <input
                type="email"
                className="input input-sm"
                placeholder="member@company.com"
                value={row.email}
                onChange={(e) =>
                  setInviteRows((prev) =>
                    prev.map((r) => (r.key === row.key ? { ...r, email: e.target.value } : r))
                  )
                }
              />
              <input
                type="text"
                className="input input-sm"
                style={{ maxWidth: 190 }}
                placeholder="Role (e.g., Content Lead)"
                value={row.teamRole}
                onChange={(e) =>
                  setInviteRows((prev) =>
                    prev.map((r) => (r.key === row.key ? { ...r, teamRole: e.target.value } : r))
                  )
                }
              />
              {inviteRows.length > 1 && (
                <button
                  type="button"
                  className="icon-btn icon-btn-sm icon-btn-danger"
                  onClick={() => setInviteRows((prev) => prev.filter((r) => r.key !== row.key))}
                  aria-label="Remove row"
                >
                  <IconClose className="icon-sm" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="modal-foot modal-foot-end" style={{ padding: "14px 0 0", borderTop: "1px solid var(--border-color)" }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Creating..." : "Create Team"}
          </button>
        </div>
      </form>
    </Modal>
  );
}