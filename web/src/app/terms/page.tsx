import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use | Mero Nakshatra",
  description: "Terms for using Mero Nakshatra charts, AI consultations and the Pro plan.",
};

const linkStyle: CSSProperties = { color: "var(--gold-bright)", textDecoration: "underline" };

export default function TermsPage() {
  return (
    <main style={{ maxWidth: "860px", margin: "0 auto", padding: "32px 20px 64px" }}>
      <p style={{ marginBottom: "var(--space-4)" }}>
        <Link href="/" className="text-link">
          Back to Mero Nakshatra
        </Link>
      </p>
      <article className="card" style={{ padding: "var(--space-6)", lineHeight: 1.65, color: "var(--text-mid)" }}>
        <span className="modal-eyebrow">Legal</span>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "var(--type-title)",
            color: "var(--text-high)",
            margin: "6px 0 4px",
          }}
        >
          Terms of Use
        </h1>
        <p style={{ fontSize: "var(--type-small)", color: "var(--text-low)", marginBottom: "var(--space-5)" }}>
          Last updated: 24 December 2026
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "16px 0 8px" }}>
          1. What Mero Nakshatra is
        </h2>
        <p>
          Mero Nakshatra provides Vedic astrology calculations, charts and AI-assisted readings for guidance and
          reflection. The source code is open under the GNU AGPL-3.0 license.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          2. Not professional advice
        </h2>
        <p>
          Astrology readings are not medical, legal, financial or mental-health advice. Do not use them as a
          substitute for a qualified professional. You are responsible for your own decisions.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          3. Accounts
        </h2>
        <p>
          You must be at least 16 years old to create an account. Keep your password private. You are responsible
          for activity on your account. Tell us through the issue tracker if you think your account was misused.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          4. Free and Pro plans
        </h2>
        <p>
          Guest use and a free account cost nothing. Pro costs $9 per month and adds extra features and a higher
          daily AI limit. Payments are processed by Dodo Payments or Stripe. You can cancel at any time.
          Cancellation stops future charges; Pro access continues until the end of the paid period. If you cancel
          or a payment fails, your account returns to the free plan.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          5. AI answers
        </h2>
        <p>
          AI answers are generated with the help of third-party model providers. They can be wrong, incomplete
          or slow, and some citations may be flagged or removed by automatic checks. Always check the cited
          sources and use your own judgment.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          6. Acceptable use
        </h2>
        <p>
          Do not abuse the service, attempt to bypass limits, attack the server, scrape at scale or use the
          service to break the law. We may block access to protect the service.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          7. Availability and changes
        </h2>
        <p>
          The service is provided as is and as available. We may change or pause features, limits or prices. If
          we change the Pro price, we will say so before it applies to you.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          8. Limitation of liability
        </h2>
        <p>
          To the extent allowed by law, we are not liable for indirect or consequential loss, or for decisions
          you make based on a reading.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          9. Contact
        </h2>
        <p>
          Questions about these terms: open an issue at{" "}
          <a href="https://github.com/Toya62/nakshatra/issues" style={linkStyle}>
            github.com/Toya62/nakshatra/issues
          </a>
          .
        </p>

        <p style={{ marginTop: "24px", fontSize: "var(--type-small)" }}>
          See also the <Link href="/privacy" style={linkStyle}>Privacy Policy</Link>.
        </p>
      </article>
    </main>
  );
}
