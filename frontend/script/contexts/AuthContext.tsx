"use client";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getStoredToken, setStoredToken } from "@/lib/api";
import { NotificationItem, User } from "@/types";
import { useToast } from "@/components/UI/ToastProvider";
interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  orgUsers: User[];
  refreshNotifications: () => Promise<void>;
  refreshOrgUsers: () => Promise<void>;
  setSession: (token: string, user: User, welcomeMsg?: boolean) => Promise<void>;
  switchDemoAccount: (userId: string) => Promise<void>;
  logout: () => void;
  refreshTrigger: number;
  triggerRefresh: () => void;
}
const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  isAdmin: false,
  notifications: [],
  unreadCount: 0,
  orgUsers: [],
  refreshNotifications: async () => {},
  refreshOrgUsers: async () => {},
  setSession: async () => {},
  switchDemoAccount: async () => {},
  logout: () => {},
  refreshTrigger: 0,
  triggerRefresh: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [orgUsers, setOrgUsers] = useState<User[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const router = useRouter();
  const { showToast } = useToast();
  const triggerRefresh = useCallback(() => {
    setRefreshTrigger((n) => n + 1);
  }, []);
  const refreshNotifications = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // Ignore transient poll errors
    }
  }, []);
  const refreshOrgUsers = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const data = await api.getUsers();
      setOrgUsers(data.users);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const data = await api.getMe();
        if (!active) return;
        setUser(data.user);
        await Promise.all([refreshNotifications(), refreshOrgUsers()]);
      } catch {
        setStoredToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [refreshNotifications, refreshOrgUsers]);
  // Poll notifications gently every 30s while authenticated
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(refreshNotifications, 30000);
    return () => clearInterval(timer);
  }, [user, refreshNotifications]);

  const setSession = useCallback(
    async (token: string, nextUser: User, welcomeMsg = true) => {
      setStoredToken(token);
      setUser(nextUser);
      await Promise.all([refreshNotifications(), refreshOrgUsers()]);
      triggerRefresh();
      if (welcomeMsg) {
        showToast(
          `Signed in as ${nextUser.name}`,
          `Role: ${nextUser.role === "admin" ? "Admin" : "Member"}`,
          "success"
        );
      }
      router.push("/dashboard");
    },
    [refreshNotifications, refreshOrgUsers, router, showToast, triggerRefresh]
  );
  const switchDemoAccount = useCallback(
    async (userId: string) => {
      try {
        const data = await api.demoSwitchUser(userId);
        await setSession(data.token, data.user, true);
      } catch (err) {
        showToast("Switch Failed", err instanceof Error ? err.message : "Could not switch account", "error");
      }
    },
    [setSession, showToast]
  );
  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    setOrgUsers([]);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role === "admin",
        notifications,
        unreadCount,
        orgUsers,
        refreshNotifications,
        refreshOrgUsers,
        setSession,
        switchDemoAccount,
        logout,
        refreshTrigger,
        triggerRefresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  return useContext(AuthContext);
}