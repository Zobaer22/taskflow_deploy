"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconBoard,
  IconLink,
  IconLogo,
  IconMoon,
  IconShield,
  IconSun,
} from "@/components/Icons";
import { PasswordInput } from "@/components/UI/PasswordInput";
import { PasswordStrength } from "@/components/UI/PasswordStrength";
import { useTheme } from "@/components/layout/ThemeProvider";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { getInitials } from "@/lib/utils";
import { User } from "@/types";
interface AuthScreenProps {
  initialMode?: "login" | "signup";
}
export function AuthScreen({ initialMode = "login" }: AuthScreenProps) {
  const router = useRouter();
  const { darkMode, toggleTheme } = useTheme();
  const { user, loading: authLoading, setSession } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [orgName, setOrgName] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [demoInvite, setDemoInvite] = useState<{ token: string; email: string; teamRole: string } | null>(null);
  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);
  useEffect(() => {
    api
      .getDemoUsers()
      .then((res) => {
        setDemoUsers(res.users || []);
        setDemoInvite(res.pendingInvite || null);
      })
      .catch(() => {});
  }, []);
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Please enter both your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.login({ email: email.trim().toLowerCase(), password });
      await setSession(res.token, res.user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!orgName.trim()) return setError("Please enter your organization name.");
    if (!fullName.trim()) return setError("Please enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError("Please enter a valid work email address.");
    }
    if (password.length < 6) return setError("Password must be at least 6 characters long.");
    if (password !== confirmPassword) return setError("Passwords do not match.");

    setSubmitting(true);
    try {
      const res = await api.signupAdmin({
        orgName: orgName.trim(),
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });
      await setSession(res.token, res.user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create organization.");
    } finally {
      setSubmitting(false);
    }
  };
  const handleDemoLogin = async (demoEmail: string) => {
    setError("");
    setSubmitting(true);
    try {
      const res = await api.login({ email: demoEmail, password: "password123" });
      await setSession(res.token, res.user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed.");
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="auth-page">
      {/* Showcase Panel */}
      <aside className="auth-showcase">
        <div className="auth-glow-1" />
        <div className="auth-glow-2" />
        <div className="brand-mark">
          <div className="brand-icon-box">
            <IconLogo />
          </div>
          <div>
            <p className="brand-name">TaskFlow</p>
            <p className="brand-tagline">Office Task Management System</p>
          </div>
        </div>
        <div className="showcase-copy">
          <h1>Organize teams, assign work, and deliver on schedule.</h1>
          <p>
            Create your organization as an Admin, generate email-only sign-up links for teammates, track live team progress, and collaborate with instant notifications.
          </p>
          <div className="showcase-features">
            <div className="showcase-feature">
              <span className="showcase-feature-icon"><IconShield className="icon-sm" /></span>
              <span>Role-based Admin &amp; Member Dashboards</span>
            </div>
            <div className="showcase-feature">
              <span className="showcase-feature-icon"><IconLink className="icon-sm" /></span>
              <span>Invite-Link Onboarding (Email + Role)</span>
            </div>
            <div className="showcase-feature">
              <span className="showcase-feature-icon"><IconBoard className="icon-sm" /></span>
              <span>Drag &amp; Drop Kanban + File Attachments</span>
            </div>
          </div>
        </div>
        <p className="showcase-footer">
          Full-Stack Next.js &bull; Node.js API &bull; PostgreSQL Database
        </p>
      </aside>
      {/* Form Area */}
      <main className="auth-main">
        <button
          type="button"
          className="icon-btn auth-theme-btn"
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
        >
          {darkMode ? <IconSun /> : <IconMoon />}
        </button>
         <div className="auth-container animate-fade-slide">
          <div className="auth-mobile-brand">
            <div className="brand-icon-box brand-icon-sm">
              <IconLogo />
            </div>
            <span className="brand-name">TaskFlow</span>
          </div>
          <div className="card auth-card">
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${mode === "login" ? "active" : ""}`}
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
              >
                Log In
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === "signup" ? "active" : ""}`}
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
              >
                Admin Sign Up
              </button>
            </div>
            <div>
              <h2 className="auth-heading">
                {mode === "signup" ? "Create Organization" : "Welcome back"}
                 </h2>
              <p className="auth-subheading">
                {mode === "signup"
                  ? "Set up your office workspace as an Admin and start building teams."
                  : "Sign in with your Admin or Member credentials to continue."}
              </p>
            </div>
            {error && <div className="alert-error">{error}</div>}
            {mode === "signup" ? (
              <form onSubmit={handleSignup} className="auth-form">
                <div className="field">
                  <label htmlFor="signup-org" className="label">Organization Name *</label>
                  <input
                    id="signup-org"
                    className="input"
                    placeholder="e.g., Horizon Labs"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="signup-name" className="label">Admin Full Name *</label>
                  <input
                    id="signup-name"
                    className="input"
                    placeholder="e.g., Jordan Lee"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="signup-email" className="label">Work Email *</label>
                  <input
                    id="signup-email"
                    type="email"
                    className="input"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="signup-password" className="label">Password *</label>
                  <PasswordInput
                    id="signup-password"
                    value={password}
                    onChange={setPassword}
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                  />
                  <PasswordStrength password={password} />
                </div>
                <div className="field">
                  <label htmlFor="signup-confirm" className="label">Confirm Password *</label>
                  <PasswordInput
                    id="signup-confirm"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
                  {submitting ? "Creating Workspace..." : "Create Organization & Sign In"}
                </button>
                <p className="auth-switch-note">
                  Already have an account?{" "}
                  <button type="button" className="btn-link" onClick={() => { setMode("login"); setError(""); }}>
                    Log In
                  </button>
                </p>
              </form>
            ) : (
                <form onSubmit={handleLogin} className="auth-form">
                <div className="field">
                  <label htmlFor="login-email" className="label">Work Email</label>
                  <input
                    id="login-email"
                    type="email"
                    className="input"
                    placeholder="admin@acmedigital.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="login-password" className="label">Password</label>
                  <PasswordInput
                    id="login-password"
                    value={password}
                    onChange={setPassword}
                    placeholder="Enter password"
                    autoComplete="current-password"
                  />
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "-10px" }}>
  <button
    type="button"
    className="btn-link"
    onClick={() => router.push("/forgot-password")}
  >
    Forgot Password?
  </button>
</div>
                <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
                  {submitting ? "Signing in..." : "Log In to Workspace"}
                </button>
                <p className="auth-switch-note">
                  New organization?{" "}
                  <button type="button" className="btn-link" onClick={() => { setMode("signup"); setError(""); }}>
                    Admin Sign Up
                  </button>
                </p>
              </form>
            )}
          </div>
          {mode === "login" && (demoUsers.length > 0 || demoInvite) && (
            <div className="card demo-box">
              <span className="label-upper">Quick Demo Access (Acme Digital)</span>
              <div className="demo-list">
                {demoUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="demo-btn"
                    disabled={submitting}
                    onClick={() => handleDemoLogin(u.email)}
                  >

                   <div className="demo-btn-left">
                      <span className={`avatar avatar-md ${u.avatarColor}`}>{getInitials(u.name)}</span>
                      <div className="min-w-0">
                        <p className="demo-btn-title truncate">{u.name}</p>
                        <p className={`demo-btn-meta truncate ${u.role === "admin" ? "meta-brand" : "meta-emerald"}`}>
                          {u.role} &bull; {u.email}
                        </p>
                      </div>
                    </div>
                    <span className={u.role === "admin" ? "meta-brand" : "meta-emerald"} style={{ fontWeight: 700, fontSize: 13 }}>
                      &rarr;
                    </span>
                  </button>
                ))}
                {demoInvite && (
                  <button
                    type="button"
                    className="demo-btn demo-btn-invite"
                    onClick={() => router.push(`/invite/${encodeURIComponent(demoInvite.token)}`)}
                  >
                    <div className="demo-btn-left">
                      <span
                        className="avatar avatar-md"
                        style={{ background: "#fde68a", color: "#92400e" }}
                      >
                        <IconLink className="icon-xs" />
                      </span>
                      <div className="min-w-0">
                        <p className="demo-btn-title truncate">Test Invite Sign-Up Link</p>
                        <p className="demo-btn-meta meta-amber truncate" style={{ textTransform: "none" }}>
                          {demoInvite.email} ({demoInvite.teamRole})
                        </p>
                      </div>
                    </div>
                    <span className="meta-amber" style={{ fontWeight: 700, fontSize: 13 }}>&rarr;</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}