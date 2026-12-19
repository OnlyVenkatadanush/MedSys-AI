import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Gradient-ringed avatar: photo if available, initials otherwise. */
export function Avatar({
  src,
  name,
  initials,
  size = 96,
}: {
  src?: string | null;
  name: string;
  initials: string;
  size?: number;
}) {
  return (
    <div
      className="relative shrink-0 rounded-[28px] bg-gradient-to-br from-teal-deep to-pulse-cyan p-[3px] shadow-[0_0_44px_-8px_rgb(52_245_197/0.65)]"
      style={{ width: size, height: size }}
    >
      {src ? (
        <img src={src} alt={name} className="h-full w-full rounded-[25px] object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-[25px] bg-bg-mist font-display text-3xl font-bold tracking-wider">
          <span className="text-pulse">{initials}</span>
        </div>
      )}
    </div>
  );
}

/** Titled glass card used for every profile section. */
export function SectionCard({
  title,
  icon: Icon,
  count,
  countLabel,
  tone = "default",
  children,
  className = "",
}: {
  title: string;
  icon: LucideIcon;
  count?: number;
  countLabel?: string;
  tone?: "default" | "alert";
  children: ReactNode;
  className?: string;
}) {
  const alert = tone === "alert";
  return (
    <section
      className={[
        "vs-card p-6",
        alert ? "!border-clay-alert/35 shadow-[0_0_60px_-24px_#ff6b5e]" : "",
        className,
      ].join(" ")}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={[
              "flex h-8 w-8 items-center justify-center rounded-lg",
              alert ? "bg-clay-alert/15 text-clay-alert" : "bg-teal-deep/10 text-teal-deep",
            ].join(" ")}
          >
            <Icon className="h-4 w-4" strokeWidth={1.9} />
          </span>
          <h2 className={`vs-eyebrow ${alert ? "!text-clay-alert" : "!text-ink/80"}`}>{title}</h2>
        </div>
        {typeof count === "number" && (
          <span className="rounded-full border border-hairline bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-stone">
            {count} {countLabel}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

/** Big-number stat tile. */
export function StatTile({
  icon: Icon,
  label,
  value,
  unit,
  accent = "#34f5c5",
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  unit?: string;
  accent?: string;
}) {
  return (
    <div className="vs-card group relative overflow-hidden p-4 transition-all duration-150 hover:-translate-y-0.5 hover:!border-teal-deep/40">
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-40"
        style={{ background: accent }}
        aria-hidden="true"
      />
      <div className="relative">
        <div className="mb-3 flex items-center gap-2 text-stone">
          <Icon className="h-4 w-4" strokeWidth={1.9} style={{ color: accent }} />
          <span className="vs-eyebrow !text-[10px]">{label}</span>
        </div>
        <p className="font-display text-[30px] font-semibold leading-none text-ink">
          {value}
          {unit && <span className="ml-1 text-[13px] font-normal text-stone">{unit}</span>}
        </p>
      </div>
    </div>
  );
}

const BMI_ZONES = [
  { label: "Underweight", from: 0, to: 18.5, color: "#fbbf24" },
  { label: "Normal", from: 18.5, to: 25, color: "#34f5c5" },
  { label: "Overweight", from: 25, to: 30, color: "#fb923c" },
  { label: "Obese", from: 30, to: 40, color: "#ff6b5e" },
];
const BMI_MIN = 15;
const BMI_MAX = 40;

export function bmiCategory(bmi: number): { label: string; color: string } {
  if (!bmi || bmi <= 0) return { label: "Unknown", color: "#8b9bb8" };
  if (bmi < 18.5) return { label: "Underweight", color: "#fbbf24" };
  if (bmi < 25) return { label: "Normal weight", color: "#34f5c5" };
  if (bmi < 30) return { label: "Overweight", color: "#fb923c" };
  return { label: "Obese", color: "#ff6b5e" };
}

/** Segmented BMI scale with a marker at the user's position. */
export function BmiGauge({ bmi }: { bmi: number }) {
  const cat = bmiCategory(bmi);
  const pos = Math.min(Math.max(((bmi - BMI_MIN) / (BMI_MAX - BMI_MIN)) * 100, 1), 99);
  const span = BMI_MAX - BMI_MIN;

  return (
    <div>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <p className="vs-eyebrow !text-[10px]">Body mass index</p>
          <p className="mt-1 font-display text-[40px] font-semibold leading-none" style={{ color: cat.color, textShadow: `0 0 30px ${cat.color}55` }}>
            {bmi > 0 ? bmi.toFixed(1) : "—"}
          </p>
        </div>
        <span
          className="rounded-full border px-3 py-1 font-mono text-[11px] font-semibold"
          style={{ color: cat.color, borderColor: `${cat.color}55`, background: `${cat.color}14` }}
        >
          {cat.label}
        </span>
      </div>

      <div className="relative pt-2">
        <div className="flex h-2.5 w-full gap-1 overflow-hidden rounded-full">
          {BMI_ZONES.map((z) => {
            const from = Math.max(z.from, BMI_MIN);
            return (
              <div
                key={z.label}
                className="h-full rounded-full"
                style={{ width: `${((z.to - from) / span) * 100}%`, background: z.color, opacity: cat.label.startsWith(z.label) ? 1 : 0.28 }}
              />
            );
          })}
        </div>
        {bmi > 0 && (
          <div
            className="absolute top-0 -translate-x-1/2 transition-all duration-500"
            style={{ left: `${pos}%` }}
          >
            <div className="h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent" style={{ borderTopColor: cat.color }} />
          </div>
        )}
      </div>

      <div className="mt-2.5 flex justify-between font-mono text-[10px] text-stone">
        <span>&lt; 18.5</span>
        <span>18.5 – 24.9</span>
        <span>25 – 29.9</span>
        <span>≥ 30</span>
      </div>
    </div>
  );
}

/** Empty placeholder inside a section card. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-hairline py-8 text-center text-[13px] text-stone">
      {children}
    </div>
  );
}
