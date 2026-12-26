"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Crown, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createCheckoutSession } from "@/lib/api";
import { useDialogFocus } from "@/lib/useDialogFocus";

export const PricingModal: React.FC = () => {
  const { pricingModalOpen, closePricingModal, user, openAuthModal } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(pricingModalOpen, closePricingModal);

  if (!pricingModalOpen) return null;

  const handleUpgrade = async () => {
    if (!user) {
      closePricingModal();
      openAuthModal();
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const url = await createCheckoutSession();
      if (url) {
        window.location.href = url;
      }
    } catch (err) {
      const message = (err as Error).message || "Unable to start checkout";
      setError(
        /not configured/i.test(message)
          ? "Upgrades are not open yet. Checkout is still being set up. Please try again later."
          : message,
      );
    } finally {
      setLoading(false);
    }
  };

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
        if (e.target === e.currentTarget) closePricingModal();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pricing-modal-title"
        lang="en"
        tabIndex={-1}
        className="card"
        style={{
          width: "100%",
          maxWidth: "880px",
          maxHeight: "90vh",
          overflowY: "auto",
          padding: "var(--space-6)",
          borderColor: "var(--border-card)",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-5)",
        }}
      >
        <button
          type="button"
          onClick={closePricingModal}
          aria-label="Close plans dialog"
          title="Close"
          className="native-btn"
          style={{ position: "absolute", top: "8px", right: "8px", width: "44px", height: "44px", padding: "0", justifyContent: "center" }}
        >
          <X size={16} aria-hidden="true" />
        </button>

        <div>
          <span className="modal-eyebrow">Mero Nakshatra Plans</span>
          <h2 id="pricing-modal-title" className="modal-title">
            Simple, <em>honest pricing.</em>
          </h2>
          <p className="modal-sub">
            Your chart, placements, yogas and life cycles are free, with no sign-in required.
            Pro adds Shadbala, KP significators, extended Dashas, Cheena PDF export and 100 AI readings per day.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "var(--space-4)" }}>
          {/* Plan 1: Guest */}
          <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <div style={{ fontWeight: 700, fontSize: "var(--type-heading)", color: "var(--text-high)" }}>Guest</div>
              <span className="badge badge-cyan">No Sign-In</span>
            </div>
            <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "var(--text-high)" }}>$0</div>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--emerald)" /> Sample chart &amp; basic D1 + MD/AD</li>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--emerald)" /> Daily Panchanga, Patro &amp; Rashifal</li>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--emerald)" /> 2 AI consultations / day</li>
            </ul>
          </div>

          {/* Plan 2: Seeker (Free Account) */}
          <div className="card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <div style={{ fontWeight: 700, fontSize: "var(--type-heading)", color: "var(--text-high)" }}>Seeker</div>
              <span className="badge badge-emerald">Free Account</span>
            </div>
            <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "var(--text-high)" }}>$0</div>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--emerald)" /> Everything in Guest</li>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--emerald)" /> Saved charts &amp; Bhava Chalit</li>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--emerald)" /> 5 AI consultations / day</li>
            </ul>
            {!user && (
              <button type="button" onClick={() => { closePricingModal(); openAuthModal(); }} className="native-btn" style={{ marginTop: "auto", padding: "10px", minHeight: "44px", justifyContent: "center" }}>
                Sign in free
              </button>
            )}
          </div>

          {/* Plan 3: Jyotish Pro */}
          <div className="card" style={{ padding: "var(--space-5)", borderColor: "var(--accent-border)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <div style={{ fontWeight: 700, fontSize: "var(--type-heading)", color: "var(--accent)", display: "flex", alignItems: "center", gap: "6px" }}>
                <Crown size={16} aria-hidden="true" /> Jyotish Pro
              </div>
              <span className="badge badge-gold">Full Depth</span>
            </div>
            <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "var(--text-high)" }}>
              $9 <span style={{ fontSize: "var(--type-small)", fontWeight: 400, color: "var(--text-low)" }}>/ month</span>
            </div>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", fontSize: "var(--type-small)", color: "var(--text-mid)" }}>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--accent)" /> Full Shadbala, Bhavabala &amp; KP detail</li>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--accent)" /> Extended Dashas, alerts &amp; Cheena PDF</li>
              <li style={{ display: "flex", gap: "8px", alignItems: "center" }}><Check size={14} color="var(--accent)" /> 100 AI consultations / day</li>
            </ul>
            <button
              type="button"
              onClick={handleUpgrade}
              disabled={loading || user?.tier === "pro"}
              className="btn-primary"
              style={{ marginTop: "auto", padding: "10px", minHeight: "44px", fontWeight: 600, justifyContent: "center" }}
            >
              {user?.tier === "pro" ? "Active Plan" : loading ? "Opening checkout..." : user ? "Upgrade to Pro" : "Sign in to Upgrade"}
            </button>
          </div>
        </div>

        <p style={{ fontSize: "var(--type-small)", color: "var(--text-low)", margin: 0, textAlign: "center" }}>
          Cancel anytime. The free chart stays free either way. Payments are handled by Dodo Payments or Stripe.
          {" "}
          <Link href="/terms" style={{ color: "var(--gold-bright)", textDecoration: "underline" }}>Terms of Use</Link>
          {" · "}
          <Link href="/privacy" style={{ color: "var(--gold-bright)", textDecoration: "underline" }}>Privacy Policy</Link>
        </p>

        {error && (
          <div role="alert" style={{ color: "var(--rose)", fontSize: "var(--type-small)" }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
