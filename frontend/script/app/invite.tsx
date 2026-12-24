"use client";
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { IconLogo, IconMoon, IconSun } from "@/components/Icons";
import { PasswordInput } from "@/components/UI/PasswordInput";
import { PasswordStrength } from "@/components/UI/PasswordStrength";
import { useTheme } from "@/components/layout/ThemeProvider";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { Invitation } from "@/types";
export default function InviteSignupPage() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent(params?.token || "");
  const router = useRouter();
  const { darkMode, toggleTheme } = useTheme();
  const { setSession } = useAuth();
  const [invite, setInvite] = useState<Invitation | null>(null);
  const [checking, setChecking] = useState(true);
  const [invalidMsg, setInvalidMsg] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!token) {
      setInvalidMsg("Missing invitation token.");
      setChecking(false);
      return;
    }
    api
      .verifyInvitation(token)
      .then((res) => {
        setInvite(res.invitation);
      })
      .catch((err) => {
        setInvalidMsg(err instanceof Error ? err.message : "This invitation link is invalid or has been revoked.");
      })
      .finally(() => setChecking(false));
  }, [token]);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter your full name.");
    if (password.length < 6) return setError("Password must be at least 6 characters long.");
    if (password !== confirmPassword) return setError("Passwords do not match.");
    setSubmitting(true);
    try {
      const res = await api.acceptInvitation(token, {
        name: name.trim(),
        password,
        confirmPassword,
      });
      await setSession(res.token, res.user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete sign-up.");
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="invite-page">
      <button
        type="button"
        className="icon-btn auth-theme-btn"
        onClick={toggleTheme}
        aria-label="Toggle dark mode"
      >
        {darkMode ? <IconSun /> : <IconMoon />}
      </button>
      <div className="card invite-card animate-fade-slide">
        <div className="brand-mark">
          <div className="brand-icon-box brand-icon-sm">
            <IconLogo />
          </div>
          <div>
            <p className="brand-name" style={{ fontSize: 15 }}>TaskFlow</p>
            <p style={{ margin: 0, fontSize: 11.5, color: "var(--text-muted)" }}>
              Member Invitation Sign Up
            </p>
          </div>
        </div>
        {checking ? (
          <div className="empty-state" style={{ padding: "24px 0" }}>
            <div className="spinner" />
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>Verifying invite link...</p>
          </div>
        ) : !invite ? (
          <div className="stack-md">
            <div className="alert-error">
              <strong style={{ display: "block", marginBottom: 4 }}>Invitation Link Unavailable</strong>
              {invalidMsg}
            </div>
            <button type="button" className="btn btn-primary btn-full" onClick={() => router.push("/login")}>
              Back to Log In
            </button>
          </div>
        ) : (
          <>
            <div className="alert-brand">
              <div className="label-upper" style={{ color: "var(--brand-600)", marginBottom: 4 }}>
                You&apos;re Invited to Join
              </div>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "var(--text-primary)" }}>
                {invite.orgName || "Organization"}
              </p>
              <p style={{ margin: "3px 0 0", fontSize: 12.5 }}>
                Role: <strong>{invite.teamRole}</strong>
                {invite.teamName ? (
                  <>
                    {" "}&bull; Team: <strong>{invite.teamName}</strong>
                  </>
                ) : null}
              </p>
            </div>
            {error && <div className="alert-error">{error}</div>}
            <form onSubmit={handleSubmit} className="auth-form">
              <div className="field">
                <label className="label">Verified Invited Email</label>
                <input type="email" readOnly value={invite.email} className="input" />
              </div>
              <div className="field">
                <label htmlFor="mem-signup-name" className="label">Full Name *</label>
                <input
                  id="mem-signup-name"
                  className="input"
                  placeholder="e.g., Elena Brooks"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="mem-signup-password" className="label">Password *</label>
                <PasswordInput
                  id="mem-signup-password"
                  value={password}
                  onChange={setPassword}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                />
                <PasswordStrength password={password} />
              </div>
              <div className="field">
                <label htmlFor="mem-signup-confirm" className="label">Confirm Password *</label>
                <PasswordInput
                  id="mem-signup-confirm"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                />
              </div>
              <button type="submit" className="btn btn-emerald btn-full" disabled={submitting}>
                {submitting ? "Joining Workspace..." : "Complete Sign Up & Open Dashboard"}
              </button>
            </form>
            <p className="auth-switch-note">
              <button type="button" className="btn-link" onClick={() => router.push("/login")}>
                &larr; Back to Log In
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}