"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  IconBell,
  IconCheckCircle,
  IconClose,
  IconLock,
  IconLogo,
  IconLogout,
  IconMenu,
  IconMoon,
  IconOverview,
  IconPlus,
  IconShield,
  IconSun,
  IconSwitchUser,
  IconTasks,
  IconTeams,
} from "@/components/Icons";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/components/layout/ThemeProvider";
import { useToast } from "@/components/UI/ToastProvider";
import { api } from "@/lib/api";
import { getInitials, relativeTime } from "@/lib/utils";
import { CreateTeamModal } from "@/components/teams/CreateTeamModal";
import { InviteLinkModal } from "@/components/teams/InviteLinkModal";
import { TaskEditorModal } from "@/components/task/TaskEditorModal";
import { Invitation, Team } from "@/types";
export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    loading,
    isAdmin,
    notifications,
    unreadCount,
    orgUsers,
    refreshNotifications,
    refreshOrgUsers,
    switchDemoAccount,
    logout,
    triggerRefresh,
  } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  // Quick-action modals accessible from sidebar
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const [teamsForModal, setTeamsForModal] = useState<Team[]>([]);
  const [createdInvites, setCreatedInvites] = useState<Invitation[]>([]);
  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);
  useEffect(() => {
    const closeMenus = () => {
      setNotifOpen(false);
      setProfileOpen(false);
    };
    window.addEventListener("click", closeMenus);
    return () => window.removeEventListener("click", closeMenus);
  }, []);
  if (loading || !user) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <span>Loading TaskFlow workspace...</span>
      </div>
    );
  }

  const openAssignTask = async () => {
    try {
      const [tRes] = await Promise.all([api.getTeams(), refreshOrgUsers()]);
      setTeamsForModal(tRes.teams);
      setAssignTaskOpen(true);
    } catch {
      showToast("Error", "Could not load teams.", "error");
    }
  };
  const navItems = [
    { href: "/dashboard", label: isAdmin ? "Overview" : "My Dashboard", icon: <IconOverview /> },
    { href: "/dashboard/teams", label: isAdmin ? "Teams & Members" : "My Teams", icon: <IconTeams /> },
    { href: "/dashboard/tasks", label: isAdmin ? "All Tasks" : "My Tasks", icon: <IconTasks /> },
    { href: "/dashboard/notifications", label: "Notifications", icon: <IconBell />, badge: unreadCount },
  ];
  const isNavActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };
  const headerTitle =
    pathname === "/dashboard"
      ? isAdmin
        ? "Organization Overview"
        : "Member Dashboard"
      : pathname.startsWith("/dashboard/teams")
      ? isAdmin
        ? "Active Teams & Roles"
        : "My Teams"
      : pathname.startsWith("/dashboard/tasks")
      ? isAdmin
        ? "Organization Tasks"
        : "My Assigned Tasks"
      : "Notifications Center";
  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      await refreshNotifications();
      showToast("All Caught Up", "All notifications marked as read.", "success");
    } catch {
      // ignore
    }
    };

    const handleNotifClick = async (notifId: string, taskId: string | null) => {
    try {
      await api.markNotificationRead(notifId);
      await refreshNotifications();
    } catch {
      // ignore
    }
    setNotifOpen(false);
    if (taskId) {
      router.push(`/dashboard/tasks?openTask=${encodeURIComponent(taskId)}`);
    } else {
      router.push("/dashboard/notifications");
    }
  };
  return (
    <div className="shell">
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-head">
          <button
            type="button"
            className="sidebar-brand-btn"
            onClick={() => {
              setSidebarOpen(false);
              router.push("/dashboard");
            }}
          >
            <div className="brand-icon-box brand-icon-sm">
              <IconLogo />
            </div>
            <div className="min-w-0">
              <p className="brand-name truncate" style={{ fontSize: 15 }}>TaskFlow</p>
              <p className="sidebar-org-name truncate">{user.orgName || "Workspace"}</p>
            </div>
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-sm sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <IconClose className="icon-sm" />
          </button>
        </div>
         <div className="sidebar-role-wrap">
          <div className={`role-pill ${isAdmin ? "role-pill-admin" : "role-pill-member"}`}>
            <span className="role-pill-left">
              {isAdmin ? <IconShield className="icon-sm" /> : <IconCheckCircle className="icon-sm" />}
              {isAdmin ? "Admin Access" : "Member View"}
            </span>
            <span className="role-pill-scope">{isAdmin ? "Full" : "Scoped"}</span>
          </div>
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item ${isNavActive(item.href) ? "active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="nav-item-left">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? <span className="nav-badge">{item.badge}</span> : null}
            </Link>
          ))}
        </nav>
        {isAdmin ? (
          <div className="sidebar-actions">
            <button type="button" className="btn btn-dark btn-full btn-sm" onClick={openAssignTask}>
              <IconPlus /> Assign Task
            </button>
            <button
              type="button"
              className="btn btn-outline btn-full btn-sm"
              onClick={() => {
                refreshOrgUsers();
                setCreateTeamOpen(true);
              }}
               >
              <IconTeams className="icon-sm" /> Create Team
            </button>
          </div>
        ) : (
          <div className="sidebar-actions">
            <div className="sidebar-hint">
              <IconLock className="icon-sm" />
              <span>Team creation &amp; deletion are managed by your organization Admin.</span>
            </div>
          </div>
        )}
        <div className="sidebar-user">
          <span className={`avatar avatar-xl ${user.avatarColor}`}>{getInitials(user.name)}</span>
          <div className="sidebar-user-info">
            <p className="sidebar-user-name truncate">{user.name}</p>
            <p className="sidebar-user-meta truncate">
              <strong className={isAdmin ? "meta-brand" : "meta-emerald"} style={{ textTransform: "uppercase" }}>
                {isAdmin ? "Admin" : "Member"}
              </strong>
              {user.jobTitle && user.jobTitle.toLowerCase() !== user.role && (
                <>
                  <span>&bull;</span>
                  <span className="truncate">{user.jobTitle}</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn-sm icon-btn-danger"
            onClick={logout}
            title="Sign Out"
            aria-label="Sign out"
          >
            <IconLogout />
          </button>
        </div>
      </aside>
      <div className="shell-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn hamburger-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <IconMenu />
            </button>
            <div className="min-w-0">
              <h1 className="topbar-title truncate">{headerTitle}</h1>
              <p className="topbar-sub truncate">
                {user.orgName || "Workspace"} &bull; {isAdmin ? "Admin Control Panel" : "Member Workspace"}
              </p>
            </div>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
            >
              {darkMode ? <IconSun /> : <IconMoon />}
            </button>
            {/* Notifications Dropdown */}
            <div className="dropdown-anchor" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
              >
                <IconBell />
                {unreadCount > 0 && <span className="bell-badge">{unreadCount}</span>}
              </button>
               {notifOpen && (
                <div className="dropdown-panel dropdown-notifs">
                  <div className="dropdown-head">
                    <span>Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}</span>
                    {unreadCount > 0 && (
                      <button type="button" className="btn-link" onClick={handleMarkAllRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="dropdown-scroll">
                    {notifications.length === 0 ? (
                      <p style={{ margin: 0, padding: 24, textAlign: "center", fontSize: 12.5, color: "var(--text-muted)" }}>
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          className={`dropdown-item ${!n.isRead ? "unread" : ""}`}
                          onClick={() => handleNotifClick(n.id, n.taskId)}
                        >
                          <span
                            className={`dot-sm ${!n.isRead ? "dot-brand" : ""}`}
                            style={{ marginTop: 5, background: !n.isRead ? undefined : "transparent" }}
                          />
                          <div className="min-w-0">
                            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700 }}>{n.title}</p>
                            <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--text-muted)", lineHeight: 1.4 }}>
                              {n.message}
                            </p>
                            <p style={{ margin: "4px 0 0", fontSize: 10.5, color: "var(--text-faint)" }}>
                              {relativeTime(n.createdAt)}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                     </div>
                  <button
                    type="button"
                    className="dropdown-footer-btn"
                    onClick={() => {
                      setNotifOpen(false);
                      router.push("/dashboard/notifications");
                    }}
                  >
                    View All Notifications
                  </button>
                </div>
              )}
            </div>
            {/* Profile Menu */}
            <div className="dropdown-anchor" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="profile-trigger"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
              >
                <span className={`avatar avatar-lg ${user.avatarColor}`}>{getInitials(user.name)}</span>
                <span className="profile-trigger-text">
                  <span className="profile-trigger-name truncate">{user.name}</span>
                  <span className={`profile-trigger-role ${isAdmin ? "meta-brand" : "meta-emerald"}`}>
                    {isAdmin ? "Admin" : "Member"}
                  </span>
                </span>
              </button>
              {profileOpen && (
                <div className="dropdown-panel dropdown-profile">
                  <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-color)" }}>
                    <p className="truncate" style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>{user.name}</p>
                    <div className="row-wrap" style={{ marginTop: 6, gap: 6 }}>
                      <span className={`badge badge-upper ${isAdmin ? "badge-team-indigo" : "badge-team-emerald"}`}>
                        {isAdmin ? "Admin" : "Member"}
                      </span>
                      {user.jobTitle && user.jobTitle.toLowerCase() !== user.role && (
                        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{user.jobTitle}</span>
                      )}
                    </div>
                    <p className="truncate" style={{ margin: "6px 0 0", fontSize: 12, color: "var(--text-faint)" }}>
                      {user.email}
                    </p>
                  </div>
                  {orgUsers.length > 1 && (
                    <div style={{ padding: "10px 12px", borderBottom: "1px solid var(--border-color)" }}>
                      <p className="label-upper row" style={{ gap: 5, margin: "0 0 6px", padding: "0 4px" }}>
                        <IconSwitchUser /> Quick Switch Account
                      </p>
                      <div style={{ maxHeight: 190, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
                        {orgUsers
                          .filter((u) => u.id !== user.id)
                          .map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              className="demo-btn"
                              style={{ padding: "7px 9px", border: "none" }}
                              onClick={() => {
                                setProfileOpen(false);
                                switchDemoAccount(u.id);
                              }}
                            >
                              <div className="demo-btn-left">
                                <span className={`avatar avatar-sm ${u.avatarColor}`}>{getInitials(u.name)}</span>
                                <div className="min-w-0">
                                  <p className="demo-btn-title truncate" style={{ fontSize: 12 }}>{u.name}</p>
                                  <p className={`demo-btn-meta ${u.role === "admin" ? "meta-brand" : "meta-emerald"}`}>
                                    {u.role}
                                    </p>
                                </div>
                              </div>
                              {u.unreadCount && u.unreadCount > 0 ? (
                                <span className="nav-badge">{u.unreadCount}</span>
                              ) : null}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                  <div style={{ padding: 8 }}>
                    <button
                      type="button"
                      className="btn btn-full btn-sm"
                      style={{ justifyContent: "flex-start", color: "#e11d48", background: "transparent" }}
                      onClick={logout}
                    >
                      <IconLogout /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="main-area">{children}</main>
      </div>
      {/* Global Sidebar Quick Action Modals */}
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
      <TaskEditorModal
        open={assignTaskOpen}
        mode="create"
        users={orgUsers}
        teams={teamsForModal}
        onClose={() => setAssignTaskOpen(false)}
        onSaved={() => {
          triggerRefresh();
          refreshNotifications();
        }}
      />
      <InviteLinkModal invites={createdInvites} onClose={() => setCreatedInvites([])} />
    </div>
  );
}