import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Mero Nakshatra",
  description: "How Mero Nakshatra uses and stores birth details, account data and AI consultation data.",
};

const linkStyle: CSSProperties = { color: "var(--gold-bright)", textDecoration: "underline" };

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>
        <p style={{ fontSize: "var(--type-small)", color: "var(--text-low)", marginBottom: "var(--space-5)" }}>
          Last updated: 24 December 2026
        </p>

        <p>
          Mero Nakshatra is an open-source Vedic astrology app. This page says what data we use, why we use it, and
          what we keep.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          1. Birth details
        </h2>
        <p>
          When you calculate a chart, you enter a date, time and place. We send these to the Mero Nakshatra server to
          run the calculation. Guest birth details are not saved to our database.
        </p>
        <p>
          If you sign in and choose to save a chart, we store the saved chart on your account until you delete
          it in the app.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          2. Account data
        </h2>
        <p>
          When you create an account with email and password, we store your name, email address and a one-way
          hash of your password. If you use Google Sign-In, we receive your email address and name from Google.
          We do not store your Google password.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          3. AI consultations
        </h2>
        <p>
          When you ask a question, the server sends your question, recent chat turns and (when chart context is
          on) your chart details to the AI provider that the server is set up to use. That provider writes the
          answer. Do not share personal details that you do not want an AI provider to process.
        </p>
        <p>
          Recent chat turns stay in server memory for up to 24 hours to give follow-up context. They are not
          written to our database. Your chat history is also saved in your browser on this device.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          4. Limits and feedback
        </h2>
        <p>
          We keep a daily count of AI questions per account or IP address to enforce free limits. When you press
          thumbs up or down, we store the rating, the model name and your account link if you are signed in. We
          do not store the question or answer text with the feedback.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          5. What stays in your browser
        </h2>
        <p>
          Guest charts, recent places, your language, theme and chat history are saved in your browser storage
          on this device. Clear your browser data to remove them.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          6. Third parties
        </h2>
        <p>Mero Nakshatra does not sell personal data. These services can receive data when needed:</p>
        <ul style={{ paddingLeft: "20px", marginTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
          <li>
            <strong style={{ color: "var(--text-high)" }}>AI provider</strong> (for example Google Gemini or
            OpenRouter): receives your question, recent chat turns and chart context to write an answer.
          </li>
          <li>
            <strong style={{ color: "var(--text-high)" }}>OpenStreetMap Nominatim</strong>: receives a place
            search only when the built-in place list has no match.
          </li>
          <li>
            <strong style={{ color: "var(--text-high)" }}>Google Sign-In</strong>: used only when you choose it.
          </li>
          <li>
            <strong style={{ color: "var(--text-high)" }}>Dodo Payments or Stripe</strong>: handle Pro checkout.
            They receive your email address and payment details. We do not store card details.
          </li>
          <li>
            <strong style={{ color: "var(--text-high)" }}>Hosting provider</strong>: runs the server and stores
            the account database.
          </li>
        </ul>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          7. Payments
        </h2>
        <p>
          Pro costs $9 per month. The payment provider handles the charge and sends us a payment event so we can
          turn Pro on or off. We do not see or store your full card number.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          8. Your choices
        </h2>
        <p>
          You can delete saved charts in the app at any time. To ask for a copy of your account data or to
          delete your account, open an issue at{" "}
          <a href="https://github.com/Toya62/nakshatra/issues" style={linkStyle}>
            github.com/Toya62/nakshatra/issues
          </a>
          . Server logs scrub coordinates, place names and search terms.
        </p>

        <h2 style={{ color: "var(--text-high)", fontSize: "var(--type-heading)", margin: "24px 0 8px" }}>
          9. Contact
        </h2>
        <p>
          Questions about privacy: open an issue at{" "}
          <a href="https://github.com/Toya62/nakshatra/issues" style={linkStyle}>
            github.com/Toya62/nakshatra/issues
          </a>
          .
        </p>

        <p style={{ marginTop: "24px", fontSize: "var(--type-small)" }}>
          See also the <Link href="/terms" style={linkStyle}>Terms of Use</Link>.
        </p>
      </article>
    </main>
  );
}
