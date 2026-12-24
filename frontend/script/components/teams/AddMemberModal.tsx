"use client";
import React, { useState } from "react";
import { Modal } from "@/components/UI/Modal";
import { IconClose, IconLink } from "@/components/Icons";
import { api } from "@/lib/api";
import { Invitation, User } from "@/types";
import { useToast } from "@/components/UI/ToastProvider";
interface AddMemberModalProps {
  open: boolean;
  onClose: () => void;
  teamId: string;
  teamName: string;
  availableMembers: User[];
  onMemberAdded: () => void;
  onInviteCreated: (invite: Invitation) => void;
}
export function AddMemberModal({
  open,
  onClose,
  teamId,
  teamName,
  availableMembers,
  onMemberAdded,
  onInviteCreated,
}: AddMemberModalProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<"invite" | "existing">("invite");
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(availableMembers[0]?.id || "");
  const [existingRole, setExistingRole] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid work email address.");
      return;
    }
    if (!inviteRole.trim()) {
      setError("Please assign a team role for this member.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createInvitation({
        teamId,
        email: email.trim().toLowerCase(),
        teamRole: inviteRole.trim(),
      });
      setEmail("");
      setInviteRole("");
      onClose();
      onInviteCreated(res.invitation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate invite.");
    } finally {
      setSubmitting(false);
    }
  };
  const handleAddExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const userId = selectedUserId || availableMembers[0]?.id;
    if (!userId) return;
    if (!existingRole.trim()) {
      setError("Please enter a team role.");
      return;
    }
     setSubmitting(true);
    try {
      const res = await api.addMemberToTeam(teamId, { userId, teamRole: existingRole.trim() });
      showToast("Member Added", res.message, "success");
      setExistingRole("");
      onClose();
      onMemberAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add member.");
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} size="lg">
      <div className="modal-head">
        <div>
          <h3 className="card-title">Add / Invite Member</h3>
          <p className="card-subtitle">
            Team: <strong style={{ color: "var(--text-primary)" }}>{teamName}</strong>
          </p>
        </div>
        <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
          <IconClose className="icon-sm" />
        </button>
      </div>
      <div style={{ padding: "16px 22px 0" }}>
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${tab === "invite" ? "active" : ""}`}
            onClick={() => {
              setTab("invite");
              setError("");
            }}
          >

           Invite via Link
          </button>
          <button
            type="button"
            className={`segmented-btn ${tab === "existing" ? "active" : ""}`}
            onClick={() => {
              setTab("existing");
              setError("");
            }}
          >
            Existing Member ({availableMembers.length})
          </button>
        </div>
      </div>
      <div className="modal-body">
        {error && <div className="alert-error">{error}</div>}
        {tab === "invite" ? (
          <form onSubmit={handleInvite} className="auth-form">
            <div className="alert-brand">
              No full name needed. Enter the member&apos;s email and role to generate a unique sign-up link where they set their Full Name and Password.
            </div>
            <div className="field">
              <label htmlFor="invite-email" className="label">Work Email *</label>
              <input
                id="invite-email"
                type="email"
                className="input"
                placeholder="teammate@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="invite-role" className="label">Team Role *</label>
               <input
                id="invite-role"
                type="text"
                className="input"
                placeholder="e.g., UX Researcher, QA Engineer"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
              />
            </div>
            <div className="row" style={{ justifyContent: "flex-end", paddingTop: 6 }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <IconLink /> {submitting ? "Generating..." : "Generate Invite Link"}
              </button>
            </div>
          </form>
        ) : availableMembers.length === 0 ? (
          <div className="empty-state" style={{ padding: "24px 12px" }}>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>All active members are already in this team.</p>
            <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)" }}>
              Use &ldquo;Invite via Link&rdquo; to invite someone new.
            </p>
          </div>
        ) : (
          <form onSubmit={handleAddExisting} className="auth-form">
            <div className="field">
              <label htmlFor="existing-member" className="label">Select Member *</label>
              <select
                id="existing-member"
                className="select"
                value={selectedUserId || availableMembers[0]?.id || ""}
                onChange={(e) => setSelectedUserId(e.target.value)}
              >
                {availableMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.email})
                  </option>
                ))}
                </select>
            </div>
            <div className="field">
              <label htmlFor="existing-role" className="label">Team Role *</label>
              <input
                id="existing-role"
                type="text"
                className="input"
                placeholder="e.g., Frontend Lead"
                value={existingRole}
                onChange={(e) => setExistingRole(e.target.value)}
              />
            </div>
            <div className="row" style={{ justifyContent: "flex-end", paddingTop: 6 }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Adding..." : "Add to Team"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}