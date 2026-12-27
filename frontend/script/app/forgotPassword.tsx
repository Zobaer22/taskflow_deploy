
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setMessage("Your email is ready. Password reset email delivery will be connected in the next step.");
  };

  return (
    <div className="auth-page">
      <main className="auth-main">
        <div className="auth-container animate-fade-slide">
          <div className="card auth-card">
            <div>
              <h2 className="auth-heading">Forgot Password?</h2>
              <p className="auth-subheading">
                Enter the email address associated with your Omnixa account.
                We'll help you reset your password.
              </p>
            </div>

            {error && <div className="alert-error">{error}</div>}

            {message && (
              <div className="alert-success">
                {message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="field">
                <label htmlFor="reset-email" className="label">
                  Work Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  className="input"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
              >
                Send Reset Link
              </button>
            </form>

            <p className="auth-switch-note">
              Remember your password?{" "}
              <button
                type="button"
                className="btn-link"
                onClick={() => router.push("/login")}
              >
                Back to Log In
              </button>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
