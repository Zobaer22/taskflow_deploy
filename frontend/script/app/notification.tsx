"use client";
import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { IconBell, IconCheck, IconCheckCircle, IconTasks, IconTeams } from "@/components/Icons";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/UI/ToastProvider";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/utils";
export default function NotificationsPage() {
  const { notifications, unreadCount, refreshNotifications } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);
  const handleMarkAll = async () => {
    try {
      await api.markAllNotificationsRead();
      await refreshNotifications();
      showToast("All Caught Up", "All notifications marked as read.", "success");
    } catch {
      showToast("Error", "Could not update notifications.", "error");
    }
  };
  const handleClick = async (notifId: string, taskId: string | null, taskExists?: boolean) => {
    try {
      await api.markNotificationRead(notifId);
      await refreshNotifications();
    } catch {
      // ignore
    }
    if (taskId && taskExists !== false) {
      router.push(`/dashboard/tasks?openTask=${encodeURIComponent(taskId)}`);
    }
  };

  return (
    <div className="page-stack animate-fade-slide" style={{ maxWidth: 880 }}>
      <div className="page-head">
        <div>
          <h2 className="page-title">Notifications Center</h2>
          <p className="page-subtitle">
            {unreadCount > 0
              ? `You have ${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}.`
              : "You are all caught up on workspace alerts."}
          </p>
        </div>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-outline" onClick={handleMarkAll}>
            <IconCheck /> Mark all as read
          </button>
        )}
      </div>
      <div className="card overflow-hidden">
        {notifications.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon-box accent-slate">
              <IconBell />
            </div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>No notifications yet</h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
              Task assignments, team updates, and status changes will appear here.
            </p>
          </div>
        ) : (
          <div className="list-divide">
            {notifications.map((n) => {
              const accentClass =
                n.type === "status_changed"
                  ? "accent-emerald"
                  : n.type === "team_added"
                  ? "accent-violet"
                  : "accent-brand";
              const icon =
                n.type === "status_changed" ? (
                  <IconCheckCircle />
                ) : n.type === "team_added" ? (
                  <IconTeams />
                ) : (
                  <IconTasks />
                );
                return (
                <button
                  key={n.id}
                  type="button"
                  className={`dropdown-item ${!n.isRead ? "unread" : ""}`}
                  style={{ padding: "18px 22px", gap: 14, borderBottom: "none" }}
                  onClick={() => handleClick(n.id, n.taskId, n.taskExists)}
                >
                  <span className={`kpi-icon-box ${accentClass}`} style={{ width: 40, height: 40, borderRadius: 12 }}>
                    {icon}
                  </span>
                  <div className="min-w-0">
                    <div className="row-between" style={{ alignItems: "flex-start" }}>
                      <p className="row" style={{ margin: 0, fontSize: 14, fontWeight: 700, gap: 8 }}>
                        <span>{n.title}</span>
                        {!n.isRead && <span className="dot-sm dot-brand" />}
                      </p>
                      <span style={{ fontSize: 11, color: "var(--text-faint)", flexShrink: 0 }}>
                        {relativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)", lineHeight: 1.5 }}>
                      {n.message}
                    </p>
                    {n.taskId && n.taskExists !== false && (
                      <span style={{ display: "inline-block", marginTop: 8, fontSize: 11.5, fontWeight: 700, color: "var(--brand-600)" }}>
                        Click to inspect task &rarr;
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}