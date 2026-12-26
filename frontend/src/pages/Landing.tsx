import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  ArrowRight,
  Activity,
  FileStack,
  HeartPulse,
  CalendarClock,
  ClipboardList,
  PenLine,
  Pill,
  MapPinned,
  MessageSquare,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  History,
  Siren,
} from "lucide-react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import "./landing.css";

/* ─────────────────────────── helpers ─────────────────────────── */

/** Scroll progress (0→1) of a tall section; frozen at mid-state for reduced motion. */
function useSectionProgress(ref: React.RefObject<HTMLElement | null>, reduced: boolean): MotionValue<number> {
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const still = useMotionValue(0.55);
  return reduced ? still : scrollYProgress;
}

function useWindowWidth(): number {
  const [w, setW] = useState(typeof window === "undefined" ? 1200 : window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

const Mark = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect width="32" height="32" rx="10" fill="url(#lpm)" />
    <path d="M5 17h5l3-7 5 13 3-6h6" stroke="#1a0b2e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <defs>
      <linearGradient id="lpm" x1="0" y1="0" x2="32" y2="32">
        <stop stopColor="#8b5cf6" />
        <stop offset=".55" stopColor="#ff6b81" />
        <stop offset="1" stopColor="#ffc66b" />
      </linearGradient>
    </defs>
  </svg>
);

/* ─────────────────────────── content ─────────────────────────── */

const LAYERS = [
  { id: "patient", name: "Patient app", tag: "Phone & web", title: "You log. You choose.", body: "Symptoms, doses, conditions and allergies go in once — and you decide which doctors can see them." },
  { id: "record", name: "Shared care record", tag: "One source of truth", title: "One record, two sides.", body: "Every prescription, note and change lives in a single record both sides read and write — never two copies drifting apart." },
  { id: "doctor", name: "Doctor workspace", tag: "Clinical view", title: "Doctors see it instantly.", body: "Adherence, new symptoms and updates appear in the patient's chart the moment they happen — no chasing, no re-entry." },
  { id: "ai", name: "AI copilot", tag: "Grounded, not guessing", title: "AI that reads the record.", body: "Chat answers are grounded in the shared record and always defer to the doctor on dosing and diagnosis." },
];

const SYNC_EVENTS = [
  "Doctor prescribes → patient's medication list updates",
  "Patient logs a dose → doctor sees adherence",
  "Patient adds a symptom → doctor's chart updates",
  "Doctor adds diet advice → patient's Diet page",
  "Appointment booked → doctor emailed",
];

const RING = [
  { icon: Users, title: "Shared care record", body: "Prescriptions, notes, symptoms and vitals kept in lockstep between doctor and patient.", tint: "rgba(139,92,246,.55)" },
  { icon: Stethoscope, title: "Your care team", body: "Browse every registered doctor, add the ones you trust, stop sharing whenever you like.", tint: "rgba(255,107,129,.5)" },
  { icon: MessageSquare, title: "Grounded AI chat", body: "Ask about your plan. Answers draw on your medicines and your doctor's notes.", tint: "rgba(91,108,255,.55)" },
  { icon: Activity, title: "Symptom graph", body: "See how symptoms connect over time and get a plain-language status at a glance.", tint: "rgba(255,198,107,.45)" },
  { icon: FileStack, title: "Lab report OCR", body: "Upload a report; metrics are extracted and trended so nothing hides in a PDF.", tint: "rgba(139,92,246,.5)" },
  { icon: Siren, title: "Red-flag triage", body: "Chest pain or stroke signs trigger an emergency prompt before anything else.", tint: "rgba(255,107,129,.55)" },
  { icon: CalendarClock, title: "Appointments by email", body: "Book a slot with your doctor and they're emailed your reason and time, with your reply address.", tint: "rgba(255,198,107,.45)" },
  { icon: MapPinned, title: "Find care nearby", body: "A live map of hospitals and clinics around you when you need someone in person.", tint: "rgba(91,108,255,.5)" },
];

/* ─────────────────────────── page ─────────────────────────── */

export default function Landing() {
  const reduced = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <div className="lp">
      <header className={`lp-nav ${scrolled ? "scrolled" : ""}`}>
        <div className="wrap">
          <Link to="/" className="lp-brand" aria-label="MedSys AI home">
            <Mark />
            <span>MedSys <small>AI</small></span>
          </Link>
          <nav className="lp-links" aria-label="Primary">
            <a href="#how" className="lp-link hide-sm">How it works</a>
            <a href="#features" className="lp-link hide-sm">Features</a>
            <Link to="/sign-in" className="lp-link">Sign in</Link>
            <Link to="/sign-up" className="lp-btn sm">Create account</Link>
          </nav>
        </div>
      </header>

      <Hero reduced={reduced} />
      <Explode reduced={reduced} />
      <Dual reduced={reduced} />
      <Ring reduced={reduced} />
      <Trust />
      <Final />

      <footer className="lp-foot">
        <div className="wrap">MedSys AI — a shared care record for doctors and patients. Not a substitute for professional medical advice.</div>
      </footer>
    </div>
  );
}

/* ─────────────────────────── 1 · hero ─────────────────────────── */

function Hero({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const stillHero = useMotionValue(0);
  const hp = reduced ? stillHero : scrollYProgress;

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 80, damping: 18 });
  const sy = useSpring(my, { stiffness: 80, damping: 18 });

  const baseX = useTransform(hp, [0, 1], [58, 20]);
  const baseZ = useTransform(hp, [0, 1], [-34, -6]);
  const rotateX = useTransform([baseX, sy], ([b, y]: number[]) => b - y * 14);
  const rotateZ = useTransform([baseZ, sx], ([b, x]: number[]) => b + x * 18);
  const y = useTransform(hp, [0, 1], [0, -140]);
  const scale = useTransform(hp, [0, 1], [1, 0.86]);
  const copyY = useTransform(hp, [0, 1], [0, 90]);
  const copyOpacity = useTransform(hp, [0, 0.8], [1, 0.15]);

  return (
    <section
      ref={ref}
      className="lp-hero"
      onMouseMove={(e) => {
        if (reduced) return;
        mx.set(e.clientX / window.innerWidth - 0.5);
        my.set(e.clientY / window.innerHeight - 0.5);
      }}
    >
      <div className="wrap">
        <motion.div style={{ y: copyY, opacity: copyOpacity }}>
          <span className="lp-eyebrow mono"><i /> One record · two portals</span>
          <h1 className="lp-h1">
            Care that stays <span className="grad-text">in sync.</span>
          </h1>
          <p className="lp-lede">
            MedSys AI gives doctors and patients a single shared record. A prescription, a note, a new symptom or an
            appointment lands on both sides the moment either one changes.
          </p>
          <div className="lp-cta">
            <Link to="/sign-up" className="lp-btn">Get started <ArrowRight size={16} /></Link>
            <Link to="/sign-in" className="lp-btn ghost">Sign in</Link>
          </div>
          <div className="lp-hint mono"><span /> Scroll to explore</div>
        </motion.div>

        <div className="scene hero-stage" aria-hidden="true">
          <motion.div className="hero-stack" style={{ rotateX, rotateZ, y, scale }}>
            {/* floating orbs for depth */}
            <div className="orb float" style={{ width: 90, height: 90, left: "-12%", top: "6%", ["--c" as string]: "#8b5cf6", transform: "translateZ(420px)" }} />
            <div className="orb float" style={{ width: 54, height: 54, right: "-6%", bottom: "8%", ["--c" as string]: "#ff6b81", transform: "translateZ(470px)", animationDelay: "-2s" }} />
            <div className="orb float" style={{ width: 34, height: 34, right: "14%", top: "-6%", ["--c" as string]: "#ffc66b", transform: "translateZ(400px)", animationDelay: "-4s" }} />

            <div className="layer" style={{ transform: "translateZ(0px)" }}>
              <span className="tag mono"><b style={{ background: "#ffc66b" }} /> Appointments</span>
              <h3>Booked in a tap</h3>
              <div className="row"><span>Follow-up · Mon 10:30</span><em>doctor emailed</em></div>
            </div>
            <div className="layer" style={{ transform: "translateZ(115px)" }}>
              <span className="tag mono"><b style={{ background: "#5b6cff" }} /> Doctor's note</span>
              <h3>Signed off by your doctor</h3>
              <div className="row"><span>Diet · low sodium</span><em>new</em></div>
            </div>
            <div className="layer" style={{ transform: "translateZ(230px)" }}>
              <span className="tag mono"><b style={{ background: "#ff6b81" }} /> Prescription</span>
              <h3>Medication, synced</h3>
              <div className="row"><span>Metformin · twice daily</span><em>active</em></div>
            </div>
            <div className="layer top" style={{ transform: "translateZ(345px)" }}>
              <span className="tag mono"><b style={{ background: "#8b5cf6" }} /> Symptom pulse</span>
              <h3>Every entry, in the chart</h3>
              <p>Illustrative preview</p>
              <svg className="ecg" viewBox="0 0 420 64" preserveAspectRatio="none">
                <path d="M0 36 H120 L136 36 L150 8 L168 58 L184 28 L196 36 H300 L316 36 L330 14 L346 54 L360 36 H420" />
              </svg>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── 2 · exploded stack ─────────────────────────── */

function Explode({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const p = useSectionProgress(ref, reduced);
  const [active, setActive] = useState(0);
  useMotionValueEvent(p, "change", (v) => setActive(Math.min(LAYERS.length - 1, Math.max(0, Math.floor(v * LAYERS.length)))));

  const rotateX = useTransform(p, [0, 1], [64, 56]);
  const rotateZ = useTransform(p, [0, 1], [-42, -14]);
  const spread = useTransform(p, [0, 0.45], [0.18, 1]);
  const unit = useWindowWidth() < 900 ? 62 : 120;

  return (
    <section id="how" ref={ref} className="pin explode" style={{ height: "420vh" }}>
      <div className="sticky">
        <div className="wrap">
          <div>
            <span className="lp-kicker mono">How it works</span>
            <h2 className="lp-section-title" style={{ marginTop: 14 }}>
              Four layers. <span className="grad-text">One truth.</span>
            </h2>
            <div className="steps" role="list">
              {LAYERS.map((l, i) => (
                <div key={l.id} role="listitem" className={`step ${i === active ? "on" : ""}`}>
                  <div className="n mono">{i + 1}</div>
                  <div>
                    <h3>{l.title}</h3>
                    <p>{l.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="scene xp-stage" aria-hidden="true">
            <motion.div className="xp-stack" style={{ rotateX, rotateZ }}>
              {LAYERS.map((l, i) => (
                <ExplodedLayer key={l.id} i={i} spread={spread} unit={unit} on={i === active} name={l.name} tag={l.tag} />
              ))}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ExplodedLayer({ i, spread, unit, on, name, tag }: { i: number; spread: MotionValue<number>; unit: number; on: boolean; name: string; tag: string }) {
  const z = useTransform(spread, (s) => i * unit * s);
  const widths = [["78%", "52%", "66%"], ["60%", "84%", "44%"], ["70%", "48%", "80%"], ["50%", "74%", "58%"]][i];
  return (
    <motion.div className={`xp-layer ${on ? "on" : ""}`} style={{ z }}>
      <div className="lbl mono"><b>{name}</b><span>{tag}</span></div>
      <div className="bars">
        {widths.map((w, k) => <i key={k} style={{ width: w }} />)}
      </div>
    </motion.div>
  );
}

/* ─────────────────────────── 3 · two portals ─────────────────────────── */

function Dual({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const p = useSectionProgress(ref, reduced);
  const [active, setActive] = useState(0);
  useMotionValueEvent(p, "change", (v) => setActive(Math.min(SYNC_EVENTS.length - 1, Math.max(0, Math.floor(v * SYNC_EVENTS.length)))));

  const patX = useTransform(p, [0, 0.55], ["-175%", "-106%"]);
  const docX = useTransform(p, [0, 0.55], ["75%", "6%"]);
  const patRY = useTransform(p, [0, 0.55], [58, 16]);
  const docRY = useTransform(p, [0, 0.55], [-58, -16]);
  const beam = useTransform(p, [0.25, 0.6], [0, 1]);
  const beamOpacity = useTransform(p, [0.2, 0.4], [0, 1]);

  return (
    <section ref={ref} className="pin dual" style={{ height: "320vh" }}>
      <div className="sticky">
        <div className="wrap">
          <div>
            <span className="lp-kicker mono">Two portals</span>
            <h2 className="lp-section-title" style={{ marginTop: 14 }}>
              Change it on one side. <span className="grad-text">See it on the other.</span>
            </h2>
          </div>

          <div className="scene dual-stage" aria-hidden="true">
            <motion.div className="beam" style={{ scaleX: beam, opacity: beamOpacity, x: "-50%", y: "-50%" }} />
            <motion.div className="portal pat p3" style={{ left: "50%", top: "50%", x: patX, y: "-50%", rotateY: patRY }}>
              <span className="mono" style={{ fontSize: 10, letterSpacing: ".16em", color: "#bcc4ff" }}>PATIENT PORTAL</span>
              <h3>Ravi's plan</h3>
              <ul>
                <li><Pill size={15} /> Medication schedule</li>
                <li><Stethoscope size={15} /> Doctors &amp; care team</li>
                <li><MessageSquare size={15} /> Grounded chat</li>
              </ul>
            </motion.div>
            <motion.div className="portal doc p3" style={{ left: "50%", top: "50%", x: docX, y: "-50%", rotateY: docRY }}>
              <span className="mono" style={{ fontSize: 10, letterSpacing: ".16em", color: "#ffc1cb" }}>DOCTOR PORTAL</span>
              <h3>Dr. Meera's panel</h3>
              <ul>
                <li><ClipboardList size={15} /> Patient overview</li>
                <li><PenLine size={15} /> Notes &amp; prescriptions</li>
                <li><CalendarClock size={15} /> Appointment requests</li>
              </ul>
            </motion.div>
          </div>

          <div className="sync-feed mono" aria-live="polite">
            {SYNC_EVENTS.map((e, i) => (
              <span key={e} className={`chip ${i === active ? "on" : ""}`}>{e}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── 4 · feature ring ─────────────────────────── */

function Ring({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const p = useSectionProgress(ref, reduced);
  const w = useWindowWidth();
  const radius = Math.max(260, Math.min(1100, w * 0.42));
  const step = 360 / RING.length;
  const rotateY = useTransform(p, [0.04, 0.96], [0, -(360 - step)]);

  return (
    <section id="features" ref={ref} className="pin" style={{ height: "380vh" }}>
      <div className="sticky" style={{ alignContent: "center", gap: 10 }}>
        <div className="wrap" style={{ textAlign: "center" }}>
          <span className="lp-kicker mono">Everything in the loop</span>
          <h2 className="lp-section-title" style={{ marginTop: 14 }}>
            Built for the <span className="grad-text">whole visit.</span>
          </h2>
        </div>
        <div className="scene lp-ring-wrap" style={{ perspective: 1700 }}>
          <motion.div className="lp-ring" style={{ rotateY, z: -radius }}>
            {RING.map((c, i) => (
              <RingCard key={c.title} c={c} i={i} n={RING.length} step={step} radius={radius} rotateY={rotateY} />
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function RingCard({ c, i, n, step, radius, rotateY }: { c: (typeof RING)[number]; i: number; n: number; step: number; radius: number; rotateY: MotionValue<number> }) {
  // Cards facing away from the viewer fade out instead of relying on backface culling.
  const opacity = useTransform(rotateY, (r) => {
    const a = ((i * step + r) * Math.PI) / 180;
    const facing = Math.cos(a); // 1 = straight at the viewer, -1 = directly behind
    return Math.max(0, Math.min(1, (facing + 0.2) / 0.55));
  });
  const visibility = useTransform(opacity, (o) => (o < 0.02 ? "hidden" : "visible"));
  return (
    <motion.div
      className="lp-ring-card"
      style={{ ["--tint" as string]: c.tint, transform: `rotateY(${i * step}deg) translateZ(${radius}px)`, opacity, visibility }}
    >
      <div>
        <div className="ic"><c.icon size={22} /></div>
        <h3 style={{ marginTop: 16 }}>{c.title}</h3>
        <p>{c.body}</p>
      </div>
      <span className="num mono">{String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
    </motion.div>
  );
}

/* ─────────────────────────── 5 · trust ─────────────────────────── */

function Trust() {
  const items = [
    { icon: UserCheck, title: "You decide who sees it", body: "Patients choose their doctors and can stop sharing at any time — access ends immediately." },
    { icon: History, title: "Every change is on record", body: "Creating or editing a shared record is audit-logged, so you can always see who changed what." },
    { icon: ShieldCheck, title: "AI that knows its place", body: "The assistant clarifies your plan; dosing and diagnosis stay with your doctor, with emergency red-flag prompts built in." },
  ];
  return (
    <section style={{ padding: "40px 0 30px" }}>
      <div className="wrap">
        <div className="trust">
          {items.map((it, i) => (
            <motion.div
              key={it.title}
              className="card"
              initial={{ opacity: 0, y: 40, rotateX: 18 }}
              whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.7, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformPerspective: 900 }}
            >
              <div className="ic"><it.icon size={22} /></div>
              <h3>{it.title}</h3>
              <p>{it.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── 6 · final CTA ─────────────────────────── */

function Final() {
  return (
    <section className="final">
      <div className="wrap">
        <motion.div
          initial={{ opacity: 0, scale: 0.88, rotateX: 20 }}
          whileInView={{ opacity: 1, scale: 1, rotateX: 0 }}
          viewport={{ once: true, margin: "-120px" }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformPerspective: 1000 }}
        >
          <span className="lp-eyebrow mono"><HeartPulse size={14} /> Ready when you are</span>
          <h2 style={{ marginTop: 22 }}>
            One record.<br />
            <span className="grad-text">Both sides in step.</span>
          </h2>
          <p className="lp-lede" style={{ marginInline: "auto", textAlign: "center" }}>
            Create your account, tell us whether you're a doctor or a patient, and start sharing a record that never goes stale.
          </p>
          <div className="lp-cta">
            <Link to="/sign-up" className="lp-btn">Create account <ArrowRight size={16} /></Link>
            <Link to="/sign-in" className="lp-btn ghost">Sign in</Link>
            <a href="#features" className="lp-btn ghost"><MapPinned size={16} /> See features</a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
