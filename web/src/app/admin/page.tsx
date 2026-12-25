"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Crown,
  RefreshCw,
  Search,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Users,
} from "lucide-react";
import {
  adminSetUserRole,
  adminSetUserTier,
  fetchAdminFeedback,
  fetchAdminOverview,
  fetchAdminUsers,
  type AdminFeedbackItem,
  type AdminOverview,
  type AdminUser,
} from "@/lib/api";

const SESSION_KEY = "nakshatra_admin_key";

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

const cardTitleStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "var(--type-heading)",
  fontWeight: 700,
  color: "var(--text-high)",
  marginBottom: "var(--space-3)",
};

export default function AdminPage() {
  const [adminKey, setAdminKey] = useState("");
  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [feedback, setFeedback] = useState<AdminFeedbackItem[]>([]);
  const [feedbackCounts, setFeedbackCounts] = useState({ up: 0, down: 0 });
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (key: string, remember: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const [nextOverview, nextUsers, nextFeedback] = await Promise.all([
        fetchAdminOverview(key),
        fetchAdminUsers(key),
        fetchAdminFeedback(key),
      ]);
      setOverview(nextOverview);
      setUsers(nextUsers);
      setFeedback(nextFeedback.feedback);
      setFeedbackCounts(nextFeedback.counts);
      setSessionKey(key);
      if (remember) {
        try {
          sessionStorage.setItem(SESSION_KEY, key);
        } catch {}
      }
    } catch (err) {
      setError((err as Error).message || "Admin request failed");
      setSessionKey(null);
      if (remember) {
        try {
          sessionStorage.removeItem(SESSION_KEY);
        } catch {}
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        setAdminKey(saved);
        void load(saved, true);
      }
    } catch {}
  }, [load]);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const key = adminKey.trim();
    if (!key) {
      setError("Enter the admin key first.");
      return;
    }
    setNotice(null);
    void load(key, true);
  };

  const handleSignOut = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {}
    setSessionKey(null);
    setAdminKey("");
    setOverview(null);
    setUsers([]);
    setFeedback([]);
    setFeedbackCounts({ up: 0, down: 0 });
    setError(null);
    setNotice(null);
  };

  const handleTier = async (user: AdminUser, tier: "free" | "pro") => {
    if (!sessionKey) return;
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      await adminSetUserTier(sessionKey, user.id, user.tenant_id, tier);
      setNotice(`${user.email} is now ${tier === "pro" ? "Pro" : "Free"}.`);
      await load(sessionKey, false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRole = async (user: AdminUser, role: "client" | "astrologer") => {
    if (!sessionKey) return;
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      await adminSetUserRole(sessionKey, user.id, user.tenant_id, role);
      setNotice(`${user.email} role set to ${role}.`);
      await load(sessionKey, false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      (u.name || "").toLowerCase().includes(q) ||
      u.tenant_id.toLowerCase().includes(q) ||
      u.tier.includes(q)
    );
  });

  return (
    <main style={{ maxWidth: "1120px", margin: "0 auto", padding: "32px 20px 64px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-3)",
          flexWrap: "wrap",
          marginBottom: "var(--space-5)",
        }}
      >
        <div>
          <span className="modal-eyebrow">Mero Nakshatra Operations</span>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "var(--type-title)",
              color: "var(--text-high)",
              margin: "4px 0 0",
            }}
          >
            Admin
          </h1>
        </div>
        <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
          <Link href="/" className="native-btn" style={{ textDecoration: "none" }}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Mero Nakshatra</span>
          </Link>
          {sessionKey && (
            <>
              <button
                type="button"
                className="native-btn"
                onClick={() => void load(sessionKey, false)}
                disabled={loading}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>{loading ? "Loading..." : "Refresh"}</span>
              </button>
              <button type="button" className="native-btn" onClick={handleSignOut}>
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Lock admin</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!sessionKey && (
        <section className="card" style={{ maxWidth: "480px", margin: "0 auto", padding: "var(--space-6)" }}>
          <h2 style={{ fontSize: "var(--type-heading)", fontWeight: 700, color: "var(--text-high)", marginBottom: "6px" }}>
            Admin sign in
          </h2>
          <p style={{ fontSize: "var(--type-small)", color: "var(--text-mid)", lineHeight: 1.55 }}>
            Enter the server <code>ADMIN_API_KEY</code> to view accounts, change plans and read answer feedback.
            The key is kept in this browser tab only.
          </p>
          <form onSubmit={handleSignIn} style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", marginTop: "var(--space-4)" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "var(--type-small)" }}>
              <span style={{ color: "var(--text-mid)" }}>Admin key</span>
              <input
                type="password"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                placeholder="Paste ADMIN_API_KEY"
                className="obs-input"
                autoComplete="off"
                required
              />
            </label>
            {error && (
              <div role="alert" style={{ color: "var(--rose)", fontSize: "var(--type-small)", lineHeight: 1.5 }}>
                {error}
              </div>
            )}
            <button type="submit" className="btn-primary" style={{ padding: "10px", fontWeight: 600 }} disabled={loading}>
              {loading ? "Checking..." : "Open admin"}
            </button>
          </form>
        </section>
      )}

      {sessionKey && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          {error && (
            <div role="alert" className="card" style={{ padding: "var(--space-3) var(--space-4)", color: "var(--rose)", fontSize: "var(--type-small)" }}>
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="card" style={{ padding: "var(--space-3) var(--space-4)", color: "var(--emerald)", fontSize: "var(--type-small)" }}>
              {notice}
            </div>
          )}

          {overview && (
            <section
              aria-label="Summary"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                gap: "var(--space-3)",
              }}
            >
              {[
                { label: "Accounts", value: overview.users_total, icon: <Users size={15} aria-hidden="true" /> },
                { label: "Pro accounts", value: overview.users_pro, icon: <Crown size={15} aria-hidden="true" /> },
                { label: "AI readings today", value: overview.ai_calls_today, icon: <Activity size={15} aria-hidden="true" /> },
                { label: "Feedback (up / down)", value: `${overview.feedback.up} / ${overview.feedback.down}`, icon: <ThumbsUp size={15} aria-hidden="true" /> },
              ].map((item) => (
                <div key={item.label} className="card" style={{ padding: "var(--space-3) var(--space-4)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "var(--type-micro)", color: "var(--text-low)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-high)", marginTop: "4px" }} className="tabular-nums">
                    {item.value}
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className="card" style={{ padding: "var(--space-4)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-3)", flexWrap: "wrap", marginBottom: "var(--space-3)" }}>
              <h2 style={{ ...cardTitleStyle, marginBottom: 0 }}>
                <Users size={17} color="var(--gold-vivid)" aria-hidden="true" />
                <span>Accounts ({users.length})</span>
              </h2>
              <div style={{ position: "relative", minWidth: "220px", flex: "0 1 280px" }}>
                <Search
                  size={14}
                  aria-hidden="true"
                  style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--text-low)" }}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search email, name, plan"
                  aria-label="Search accounts"
                  className="obs-input"
                  style={{ paddingLeft: "32px", width: "100%" }}
                />
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <p style={{ color: "var(--text-mid)", fontSize: "var(--type-small)" }}>
                {users.length === 0 ? "No accounts yet." : "No accounts match this search."}
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "860px", fontSize: "var(--type-small)" }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "var(--text-low)", fontSize: "var(--type-micro)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Account</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Tenant</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Plan</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Role</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>AI today</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Joined</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "10px", color: "var(--text-high)" }}>
                          <div style={{ fontWeight: 600 }}>{u.email}</div>
                          <div style={{ color: "var(--text-low)", fontSize: "var(--type-micro)" }}>
                            {u.name || "No name"} · {u.provider === "google" ? "Google" : "Email"}
                          </div>
                        </td>
                        <td style={{ padding: "10px", color: "var(--text-mid)" }}>{u.tenant_id}</td>
                        <td style={{ padding: "10px" }}>
                          <span className={`badge ${u.tier === "pro" ? "badge-gold" : "badge-cyan"}`}>
                            {u.tier === "pro" ? "Pro" : "Free"}
                          </span>
                        </td>
                        <td style={{ padding: "10px", color: "var(--text-mid)" }}>{u.role}</td>
                        <td style={{ padding: "10px", color: "var(--text-mid)" }} className="tabular-nums">{u.used_today}</td>
                        <td style={{ padding: "10px", color: "var(--text-low)", fontSize: "var(--type-micro)", whiteSpace: "nowrap" }}>
                          {formatWhen(u.created_at)}
                        </td>
                        <td style={{ padding: "10px" }}>
                          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="native-btn"
                              disabled={busyId === u.id}
                              onClick={() => void handleTier(u, u.tier === "pro" ? "free" : "pro")}
                            >
                              {u.tier === "pro" ? "Make Free" : "Make Pro"}
                            </button>
                            <button
                              type="button"
                              className="native-btn"
                              disabled={busyId === u.id}
                              onClick={() => void handleRole(u, u.role === "astrologer" ? "client" : "astrologer")}
                            >
                              {u.role === "astrologer" ? "Set client" : "Set astrologer"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card" style={{ padding: "var(--space-4)" }}>
            <h2 style={cardTitleStyle}>
              <ThumbsUp size={17} color="var(--gold-vivid)" aria-hidden="true" />
              <span>Answer feedback ({feedbackCounts.up} up / {feedbackCounts.down} down)</span>
            </h2>
            {feedback.length === 0 ? (
              <p style={{ color: "var(--text-mid)", fontSize: "var(--type-small)" }}>
                No feedback yet. Ratings from the Consult page will appear here.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "720px", fontSize: "var(--type-small)" }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "var(--text-low)", fontSize: "var(--type-micro)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Rating</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Account</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Model</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>When</th>
                      <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>Comment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feedback.map((f) => (
                      <tr key={`${f.tenant_id}-${f.message_id}`} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "10px" }}>
                          {f.rating === "up" ? (
                            <ThumbsUp size={15} color="var(--emerald)" aria-label="Good answer" />
                          ) : (
                            <ThumbsDown size={15} color="var(--rose)" aria-label="Bad answer" />
                          )}
                        </td>
                        <td style={{ padding: "10px", color: "var(--text-mid)" }}>
                          {f.user_email || "Guest"}
                          {f.tenant_id !== "default" ? ` (${f.tenant_id})` : ""}
                        </td>
                        <td style={{ padding: "10px", color: "var(--text-mid)", fontFamily: "var(--font-mono)", fontSize: "var(--type-micro)" }}>
                          {f.model || "-"}
                        </td>
                        <td style={{ padding: "10px", color: "var(--text-low)", fontSize: "var(--type-micro)", whiteSpace: "nowrap" }}>
                          {formatWhen(f.created_at)}
                        </td>
                        <td style={{ padding: "10px", color: "var(--text-mid)" }}>{f.comment || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p style={{ fontSize: "var(--type-micro)", color: "var(--text-low)", marginTop: "var(--space-3)", marginBottom: 0 }}>
              Feedback stores the rating, model name and account link only. Question and answer text are not stored.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
