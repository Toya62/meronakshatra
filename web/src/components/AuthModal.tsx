"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Lock, Mail, User, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { requestPasswordReset, resetPassword } from "@/lib/api";
import { useDialogFocus } from "@/lib/useDialogFocus";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

type AuthMode = "login" | "register" | "forgot" | "reset";

const HEADINGS: Record<AuthMode, { title: string; sub: string }> = {
  login: {
    title: "Sign in to Mero Nakshatra",
    sub: "Sign in for 5 AI consultations each day and saved chart history.",
  },
  register: {
    title: "Create Free Account",
    sub: "Start with 5 free AI readings every day. Birth charts remain unlimited.",
  },
  forgot: {
    title: "Reset your password",
    sub: "Enter your account email. We will send a reset link that works for 30 minutes.",
  },
  reset: {
    title: "Choose a new password",
    sub: "Use at least 8 characters. You can sign in right after you save it.",
  },
};

export const AuthModal: React.FC = () => {
  const { authModalOpen, closeAuthModal, login, register, loginGoogle, openAuthModal } = useAuth();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(authModalOpen, closeAuthModal);

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  // A reset link arrives as /?reset_token=... and opens this dialog in reset mode.
  useEffect(() => {
    try {
      const token = new URLSearchParams(window.location.search).get("reset_token");
      if (token) {
        setResetToken(token);
        setMode("reset");
        setNotice(null);
        setError(null);
        openAuthModal();
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const showGoogle = mode === "login" || mode === "register";
    if (!authModalOpen || !showGoogle || !googleClientId || !googleBtnRef.current) return;
    let cancelled = false;

    const initGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          if (!resp.credential) return;
          setError(null);
          setSubmitting(true);
          try {
            await loginGoogle(resp.credential);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setSubmitting(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        width: 340,
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else if (!document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [authModalOpen, googleClientId, loginGoogle, mode]);

  if (!authModalOpen) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword("");
    setConfirmPassword("");
  };

  const clearResetTokenFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("reset_token");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === "forgot") {
      setSubmitting(true);
      try {
        const message = await requestPasswordReset(email);
        setNotice(message);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === "reset") {
      if (password.length < 8) {
        setError("Use at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("The passwords do not match.");
        return;
      }
      setSubmitting(true);
      try {
        const message = await resetPassword(resetToken, password);
        clearResetTokenFromUrl();
        setResetToken("");
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setNotice(message);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password, name);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const heading = HEADINGS[mode];
  const showTabs = mode === "login" || mode === "register";
  const showPasswordField = mode !== "forgot";
  const passwordLabel =
    mode === "reset" ? "New password" : mode === "register" ? "Password" : "Password";
  const submitLabel = submitting
    ? "Please wait..."
    : mode === "login"
      ? "Sign In"
      : mode === "register"
        ? "Create Account"
        : mode === "forgot"
          ? "Send reset link"
          : "Update password";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 300,
        background: "var(--bg-overlay)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--space-4)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        lang="en"
        tabIndex={-1}
        className="card"
        style={{
          width: "100%",
          maxWidth: "420px",
          maxHeight: "92vh",
          overflowY: "auto",
          padding: "var(--space-6)",
          borderColor: "var(--gold-border)",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign in dialog"
          title="Close"
          className="native-btn"
          style={{ position: "absolute", top: "8px", right: "8px", width: "44px", height: "44px", padding: "0", justifyContent: "center" }}
        >
          <X size={16} aria-hidden="true" />
        </button>

        <div>
          <h2
            id="auth-modal-title"
            style={{ fontFamily: "var(--font-serif)", fontSize: "var(--type-title)", color: "var(--text-high)" }}
          >
            {heading.title}
          </h2>
          <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", marginTop: "4px" }}>
            {heading.sub}
          </p>
        </div>

        {showTabs && (
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              aria-pressed={mode === "login"}
              className={mode === "login" ? "btn-primary" : "native-btn"}
              style={{ flex: 1, padding: "10px", minHeight: "44px", justifyContent: "center" }}
              onClick={() => switchMode("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              aria-pressed={mode === "register"}
              className={mode === "register" ? "btn-primary" : "native-btn"}
              style={{ flex: 1, padding: "10px", minHeight: "44px", justifyContent: "center" }}
              onClick={() => switchMode("register")}
            >
              Register
            </button>
          </div>
        )}

        {showTabs && (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "center" }}>
            {googleClientId ? (
              <div ref={googleBtnRef} />
            ) : (
              <button
                type="button"
                onClick={() =>
                  setError(
                    "Google Sign-In needs NEXT_PUBLIC_GOOGLE_CLIENT_ID and GOOGLE_OAUTH_CLIENT_ID configured.",
                  )
                }
                className="native-btn"
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  justifyContent: "center",
                  gap: "8px",
                  fontWeight: 600,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
                  <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.8-2.1-6.8-5H1.2v3.1C3.2 21.3 7.3 24 12 24z" />
                  <path fill="#FBBC05" d="M5.2 14.2c-.2-.7-.4-1.4-.4-2.2s.2-1.5.4-2.2V6.7H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l4-3.1z" />
                  <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.7l4 3.1c1-2.9 3.6-5 6.8-5z" />
                </svg>
                <span>{mode === "login" ? "Continue with Google" : "Sign up with Google"}</span>
              </button>
            )}
            <div style={{ fontSize: "var(--type-micro)", color: "var(--text-low)" }}>or continue with email</div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          {mode === "register" && (
            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "var(--type-small)" }}>
              <span style={{ color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "6px" }}>
                <User size={13} aria-hidden="true" /> Name
              </span>
              <input
                id="auth-name"
                name="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
                className="obs-input"
              />
            </label>
          )}

          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "var(--type-small)" }}>
            <span style={{ color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "6px" }}>
              <Mail size={13} aria-hidden="true" /> Email
            </span>
            <input
              id="auth-email"
              name="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              className="obs-input"
            />
          </label>

          {showPasswordField && (
            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "var(--type-small)" }}>
              <span style={{ color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "6px" }}>
                <Lock size={13} aria-hidden="true" /> {passwordLabel}
              </span>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="obs-input"
                  style={{ paddingRight: "48px" }}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  style={{
                    position: "absolute",
                    right: "2px",
                    width: "44px",
                    height: "44px",
                    background: "transparent",
                    border: "none",
                    color: "var(--text-low)",
                    cursor: "pointer",
                    padding: "0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                </button>
              </div>
            </label>
          )}

          {mode === "reset" && (
            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "var(--type-small)" }}>
              <span style={{ color: "var(--text-mid)", display: "flex", alignItems: "center", gap: "6px" }}>
                <Lock size={13} aria-hidden="true" /> Confirm new password
              </span>
              <input
                id="auth-confirm-password"
                name="confirm_password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Type the password again"
                className="obs-input"
                autoComplete="new-password"
              />
            </label>
          )}

          {mode === "login" && (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--gold-bright)",
                  cursor: "pointer",
                  fontSize: "var(--type-micro)",
                  textDecoration: "underline",
                  padding: "10px 4px",
                  minHeight: "40px",
                }}
              >
                Forgot password?
              </button>
            </div>
          )}

          {notice && (
            <div
              role="status"
              style={{
                color: "var(--emerald)",
                fontSize: "var(--type-small)",
                background: "var(--emerald-dim)",
                border: "1px solid rgba(16,185,129,0.25)",
                borderRadius: "var(--radius-sm)",
                padding: "8px 10px",
              }}
            >
              {notice}
            </div>
          )}

          {error && (
            <div role="alert" style={{ color: "var(--rose)", fontSize: "var(--type-small)" }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn-primary" style={{ padding: "10px", minHeight: "44px", fontWeight: 600 }}>
            {submitLabel}
          </button>

          {(mode === "forgot" || mode === "reset") && (
            <button
              type="button"
              className="native-btn"
              style={{ padding: "10px", minHeight: "44px", justifyContent: "center" }}
              onClick={() => {
                clearResetTokenFromUrl();
                setResetToken("");
                switchMode("login");
              }}
            >
              Back to sign in
            </button>
          )}
        </form>

        <p style={{ fontSize: "var(--type-micro)", color: "var(--text-low)", textAlign: "center", margin: 0 }}>
          By continuing, you agree to the{" "}
          <Link href="/terms" style={{ color: "var(--gold-bright)", textDecoration: "underline" }}>
            Terms of Use
          </Link>{" "}
          and{" "}
          <Link href="/privacy" style={{ color: "var(--gold-bright)", textDecoration: "underline" }}>
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
};
