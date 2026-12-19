import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowLeft, ShieldCheck, Users } from "lucide-react";
import { SyncField } from "@/components/SyncField";
import "@/pages/landing.css";

const POINTS = [
  { icon: Users, title: "One shared record", body: "Prescriptions, notes and symptoms stay identical for doctor and patient." },
  { icon: ShieldCheck, title: "You control access", body: "Patients choose their doctors and can stop sharing at any time." },
  { icon: Activity, title: "Grounded AI assistance", body: "Answers draw on the shared record and defer to your doctor." },
];

const Mark = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect width="32" height="32" rx="10" fill="url(#afm)" />
    <path d="M5 17h5l3-7 5 13 3-6h6" stroke="#1a0b2e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <defs>
      <linearGradient id="afm" x1="0" y1="0" x2="32" y2="32">
        <stop stopColor="#8b5cf6" />
        <stop offset=".55" stopColor="#ff6b81" />
        <stop offset="1" stopColor="#ffc66b" />
      </linearGradient>
    </defs>
  </svg>
);

/** Full-bleed two-panel frame shared by sign-in, sign-up and role setup. */
export function AuthFrame({ title, subtitle, children, wide = false }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="lp">
      <SyncField intensity={1} />
      <div className="af">
        <aside className="af-side">
          <Link to="/" className="lp-brand" aria-label="MedSys AI home">
            <Mark />
            <span>MedSys <small>AI</small></span>
          </Link>

          <div>
            <span className="lp-eyebrow mono"><i /> One record · two portals</span>
            <h2 style={{ marginTop: 22 }}>
              Care that stays <span className="grad-text">in sync.</span>
            </h2>
            <p className="lede">A shared record for doctors and patients — every prescription, note and symptom lands on both sides the moment it changes.</p>
          </div>

          <div className="af-points">
            {POINTS.map((p) => (
              <div key={p.title} className="af-point vs-trace">
                <span className="ic"><p.icon size={18} /></span>
                <div>
                  <b>{p.title}</b>
                  <span>{p.body}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="af-visual" aria-hidden="true">
            <div className="af-stack">
              <div className="af-layer" />
              <div className="af-layer" />
              <div className="af-layer" />
            </div>
          </div>
        </aside>

        <main className="af-main" style={{ position: "relative" }}>
          <div className="af-top">
            <Link to="/" className="lp-brand"><Mark /><span>MedSys <small>AI</small></span></Link>
            <Link to="/" className="lp-link"><ArrowLeft size={14} style={{ display: "inline", marginRight: 6 }} />Home</Link>
          </div>
          <div className={`af-panel ${wide ? "wide" : ""}`}>
            <div style={{ marginBottom: 26 }}>
              <h1 style={{ fontSize: "clamp(28px, 2.6vw, 44px)", fontWeight: 700, lineHeight: 1.1 }}>{title}</h1>
              {subtitle && <p style={{ color: "var(--lp-muted)", marginTop: 10, fontSize: 14, lineHeight: 1.6 }}>{subtitle}</p>}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
