"use client";
import React from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/UI/Modal";
import { IconClose, IconCopy, IconExternalLink, IconLink } from "@/components/Icons";
import { Invitation } from "@/types";
import { getInviteUrl } from "@/lib/utils";
import { useToast } from "@/components/UI/ToastProvider";
interface InviteLinkModalProps {
  invites: Invitation[];
  onClose: () => void;
}
export function InviteLinkModal({ invites, onClose }: InviteLinkModalProps) {
  const { showToast } = useToast();
  const router = useRouter();
  const handleCopy = async (token: string) => {
    const url = getInviteUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link Copied", "Share this link with the invited member.", "success");
    } catch {
      showToast("Copy Manually", "Select the link field and press Ctrl/Cmd + C.", "info");
    }
  };
  return (
    <Modal open={invites.length > 0} onClose={onClose} size="lg">
      <div className="modal-head">
        <div className="row" style={{ gap: 10 }}>
          <span
            className="toast-icon"
            style={{
              width: 36,
              height: 36,
              background: "rgba(16,185,129,0.14)",
              color: "#059669",
            }}
          >
             <IconLink className="icon-sm" />
          </span>
          <div>
            <h3 className="card-title">Invite Link{invites.length > 1 ? "s" : ""} Ready</h3>
            <p className="card-subtitle">
              Share {invites.length > 1 ? "these links" : "this link"} so members enter Full Name &amp; Password to join.
            </p>
          </div>
        </div>
        <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
          <IconClose className="icon-sm" />
        </button>
      </div>
      <div className="modal-body">
        {invites.map((inv) => {
          const url = getInviteUrl(inv.token);
          return (
            <div
              key={inv.id}
              style={{
                padding: 15,
                borderRadius: 14,
                background: "var(--bg-subtle-2)",
                border: "1px solid var(--border-color)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div className="row-between">
                <div className="min-w-0">
                  <p className="truncate" style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>
                    {inv.email}
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--text-muted)" }}>

                  {inv.teamRole}
                    {inv.teamName ? ` • ${inv.teamName}` : ""}
                  </p>
                </div>
                <span className="badge badge-upper badge-pending">Pending Sign-Up</span>
              </div>
              <input type="text" readOnly value={url} className="input input-sm" style={{ fontFamily: "monospace" }} />
              <div className="row-wrap">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleCopy(inv.token)}>
                  <IconCopy /> Copy Link
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onClose();
                    router.push(`/invite/${encodeURIComponent(inv.token)}`);
                  }}
                >
                  <IconExternalLink /> Open Invite Link (Test Sign Up)
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="modal-foot modal-foot-end">
        <button type="button" className="btn btn-dark btn-sm" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}