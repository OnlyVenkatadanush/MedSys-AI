import { motion } from "framer-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface StatusBannerProps {
  status: any;
  note: string;
}

type StatusKey = "stable" | "moderate" | "serious";

const STATUS_STYLES: Record<
  StatusKey,
  { label: string; color: string; textClass: string; pulse: boolean; beat: string; speed: number }
> = {
  stable: {
    label: "Stable",
    color: "#8b5cf6",
    textClass: "text-status-stable",
    pulse: false,
    // calm, regular heartbeat
    beat: "M0 30 H70 L82 30 L92 12 L104 50 L114 30 H190 L202 30 L212 12 L224 50 L234 30 H320",
    speed: 3.2,
  },
  moderate: {
    label: "Moderate",
    color: "#ffc66b",
    textClass: "text-status-moderate",
    pulse: false,
    beat: "M0 30 H50 L60 30 L68 8 L78 54 L86 30 H130 L140 30 L148 8 L158 54 L166 30 H210 L220 30 L228 8 L238 54 L246 30 H320",
    speed: 2.2,
  },
  serious: {
    label: "Serious",
    color: "#ff6b81",
    textClass: "text-status-serious",
    pulse: true,
    // fast, jagged
    beat: "M0 30 H30 L38 6 L48 56 L56 30 H80 L88 4 L98 58 L106 30 H130 L138 6 L148 56 L156 30 H180 L188 4 L198 58 L206 30 H230 L238 6 L248 56 L256 30 H320",
    speed: 1.2,
  },
};

export function StatusBanner({ status, note }: StatusBannerProps) {
  const reduced = useReducedMotion();
  const key: StatusKey = status === "moderate" || status === "serious" ? status : "stable";
  const style = STATUS_STYLES[key];
  const animate = style.pulse && !reduced;

  return (
    <motion.div
      data-status={key}
      className="vs-card vs-status relative overflow-hidden px-6 py-7 sm:px-9 sm:py-10"
      animate={animate ? { opacity: [1, 0.88, 1] } : { opacity: 1 }}
      transition={animate ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : undefined}
    >
      {/* ambient status glow */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
        style={{ background: style.color }}
        aria-hidden="true"
      />

      {/* heartbeat line */}
      <svg
        className="pointer-events-none absolute bottom-3 right-4 hidden h-16 w-[320px] opacity-80 sm:block"
        viewBox="0 0 320 60"
        fill="none"
        aria-hidden="true"
      >
        <path d={style.beat} stroke={style.color} strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <motion.path
          d={style.beat}
          stroke={style.color}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: `drop-shadow(0 0 6px ${style.color})` }}
          initial={{ pathLength: 0, opacity: 1 }}
          animate={reduced ? { pathLength: 1 } : { pathLength: [0, 1, 1], opacity: [1, 1, 0] }}
          transition={reduced ? undefined : { duration: style.speed, repeat: Infinity, ease: "linear" }}
        />
      </svg>

      <div className="relative">
        <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-stone">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: style.color, boxShadow: `0 0 12px ${style.color}` }}
          />
          System status
        </p>
        <h2
          className={["mt-3 font-display text-[52px] font-bold leading-none tracking-tight sm:text-[72px]", style.textClass].join(" ")}
          style={{ textShadow: `0 0 40px ${style.color}55` }}
        >
          {style.label}
        </h2>
        <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink/75">{note}</p>
      </div>
    </motion.div>
  );
}
