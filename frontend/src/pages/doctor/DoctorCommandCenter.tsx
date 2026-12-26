import React, { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "@clerk/clerk-react";
import { PageHeader } from "@/components/PageHeader";
import { fetchCommandCenter } from "@/services/clinicalService";
import type { CommandCenterData } from "@/types";
import type { LucideIcon } from "lucide-react";
import {
  Users,
  Calendar,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Activity,
  Siren,
  CheckCircle2,
  Clock,
  Sparkles,
  BarChart3,
  Search,
  FlaskConical,
  CalendarCheck,
} from "lucide-react";

/* ---------- small building blocks ---------- */

function KpiCard({
  icon: Icon,
  label,
  value,
  footer,
  accent,
  loading,
  onClick,
  title,
  glow = true,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  footer: string;
  accent: string;
  glow?: boolean;
  loading: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="vs-card group relative overflow-hidden p-5 text-left transition-all duration-150 hover:-translate-y-0.5"
      style={{ ["--kpi" as string]: accent }}
    >
      {glow && (
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-2xl transition-opacity duration-200 group-hover:opacity-45"
          style={{ background: accent }}
          aria-hidden="true"
        />
      )}
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="vs-eyebrow !text-[10.5px]">{label}</span>
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-110"
            style={{ background: `${accent}1f`, color: accent }}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
          </span>
        </div>
        <p
          className="mt-4 font-display text-[44px] font-bold leading-none tracking-tight text-ink"
          style={glow ? { textShadow: `0 0 36px ${accent}44` } : undefined}
        >
          {loading ? <span className="inline-block h-10 w-14 animate-pulse rounded-lg bg-white/10" /> : value}
        </p>
        <div className="mt-3 flex items-center justify-between font-mono text-[11px] font-semibold" style={{ color: accent }}>
          <span>{footer}</span>
          <ArrowUpRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100" />
        </div>
      </div>
    </button>
  );
}

function Panel({
  id,
  icon: Icon,
  title,
  right,
  tone = "default",
  children,
  className = "",
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  right?: ReactNode;
  tone?: "default" | "alert";
  children: ReactNode;
  className?: string;
}) {
  const alert = tone === "alert";
  return (
    <section
      id={id}
      className={[
        "vs-card scroll-mt-6 p-6",
        className,
      ].join(" ")}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={[
              "flex h-9 w-9 items-center justify-center rounded-xl",
              alert ? "bg-clay-alert/15 text-clay-alert" : "bg-teal-deep/10 text-teal-deep",
            ].join(" ")}
          >
            <Icon className={`h-[18px] w-[18px] ${alert ? "animate-pulse" : ""}`} strokeWidth={1.9} />
          </span>
          <h2 className="whitespace-nowrap font-display text-[19px] font-semibold tracking-tight text-ink">{title}</h2>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ icon: Icon, title, text, tone = "mint" }: { icon: LucideIcon; title: string; text?: string; tone?: "mint" | "muted" }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-hairline px-6 py-10 text-center">
      <span className={`flex h-12 w-12 items-center justify-center rounded-full ${tone === "mint" ? "bg-teal-deep/10 text-teal-deep" : "bg-white/5 text-stone"}`}>
        <Icon className="h-6 w-6" strokeWidth={1.7} />
      </span>
      <p className="font-display text-[15px] font-semibold text-ink">{title}</p>
      {text && <p className="max-w-xs text-[12.5px] leading-relaxed text-stone">{text}</p>}
    </div>
  );
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl border border-hairline bg-white/[0.04] ${className}`} />;
}

const QUICK_ACTIONS = [
  { to: "/doctor/patients", icon: Users, label: "Patients" },
  { to: "/doctor/copilot", icon: Sparkles, label: "Clinical copilot" },
  { to: "/doctor/appointments", icon: Calendar, label: "Appointments" },
  { to: "/doctor/analytics", icon: BarChart3, label: "Analytics" },
];

/* ---------- page ---------- */

export const DoctorCommandCenter: React.FC = () => {
  const { user } = useUser();
  const [data, setData] = useState<CommandCenterData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const doctorDisplayName =
    user?.fullName ||
    (user?.firstName ? `Dr. ${user.firstName} ${user.lastName || ""}`.trim() : "") ||
    "Dr. Clinician";

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchCommandCenter();
      setData(res);
    } catch (err: any) {
      console.error("Failed to load Command Center", err);
      setError("Failed to connect to the backend clinical server.");
    } finally {
      setLoading(false);
    }
  };

  const priorityAlerts = data?.priority_queue || [];
  const todaysAppointments = data?.todays_appointments || [];
  const pendingLabs = data?.pending_labs_count ?? 0;
  const activeAlerts = data?.active_alerts_count ?? 0;

  const jumpToTriage = () => {
    const el = document.getElementById("priority-triage-section");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else navigate("/doctor/patients");
  };

  return (
    <div className="space-y-8 pb-16">
      <PageHeader
        eyebrow="Clinical command center"
        title={`Good day, ${doctorDisplayName}`}
        meta={
          loading
            ? "Syncing your clinical priority queue…"
            : `${data?.todays_appointments_count || 0} appointment(s) today · ${activeAlerts} active triage alert(s)`
        }
      />

      <div className="space-y-6 px-5 sm:px-8">
        {/* Quick actions + command palette hint */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2.5">
            {QUICK_ACTIONS.map((a) => (
              <button
                key={a.to}
                type="button"
                onClick={() => navigate(a.to)}
                className="vs-btn-ghost group !py-2"
              >
                <a.icon className="h-4 w-4 text-teal-deep" strokeWidth={1.9} />
                {a.label}
                <ArrowRight className="h-3.5 w-3.5 -translate-x-1 text-stone opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5 rounded-full border border-hairline bg-white/[0.03] px-4 py-2 font-mono text-[11.5px] text-stone">
            <Search className="h-3.5 w-3.5 text-teal-deep" />
            <span>Search patients &amp; tools</span>
            <kbd className="rounded-md border border-hairline bg-black/30 px-1.5 py-0.5 font-bold text-ink">Ctrl K</kbd>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-clay-alert/30 bg-clay-alert/10 px-4 py-3 text-[13px] text-clay-alert">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={loadData} className="font-semibold underline underline-offset-2">
              Retry
            </button>
          </div>
        )}

        {/* KPI row */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <KpiCard
            icon={Users}
            label="Patients"
            value={data?.total_patients ?? 0}
            footer="Active panel"
            accent="#8b5cf6"
            loading={loading}
            onClick={() => navigate("/doctor/patients")}
            title="View all patients"
          />
          <KpiCard
            icon={CalendarCheck}
            label="Appointments today"
            value={data?.todays_appointments_count ?? 0}
            footer="Scheduled visits"
            accent="#8b5cf6"
            loading={loading}
            onClick={() => navigate("/doctor/appointments")}
            title="View today's schedule"
          />
          <KpiCard
            icon={FlaskConical}
            label="Lab reviews"
            value={pendingLabs}
            footer={pendingLabs > 0 ? `${pendingLabs} pending review` : "All reviewed"}
            accent="#ffc66b"
            loading={loading}
            onClick={() => navigate("/doctor/patients")}
            title="View patient lab reports"
          />
          <KpiCard
            icon={Siren}
            label="Triage alerts"
            value={activeAlerts}
            footer={activeAlerts > 0 ? "Needs your review" : "Panel is stable"}
            accent="#ff6b81"
            glow={false}
            loading={loading}
            onClick={jumpToTriage}
            title="Jump to priority triage"
          />
        </div>

        {/* Main grid: priority queue + schedule */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* PRIORITY QUEUE */}
          <Panel
            id="priority-triage-section"
            icon={Siren}
            title="Needs your attention"
            tone={priorityAlerts.length > 0 ? "alert" : "default"}
            className="xl:col-span-2"
            right={
              <span
                className={`rounded-full border px-3 py-1 font-mono text-[11px] font-bold ${
                  priorityAlerts.length > 0
                    ? "border-clay-alert/40 bg-clay-alert/10 text-clay-alert"
                    : "border-hairline text-stone"
                }`}
              >
                {loading ? "Loading…" : `${priorityAlerts.length} to review`}
              </span>
            }
          >
            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-40" />
                ))}
              </div>
            ) : priorityAlerts.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No urgent triage alerts"
                text="All patient panels are stable. No critical lab or adherence flags are pending."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {priorityAlerts.map((alert) => {
                  const critical = alert.severity === "critical";
                  return (
                    <div
                      key={alert.id}
                      className={[
                        "group relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-4 pl-5 transition-all duration-150 hover:-translate-y-0.5",
                        critical
                          ? "border-clay-alert/35 bg-white/[0.03] hover:border-clay-alert/70"
                          : "border-hairline bg-white/[0.03] hover:border-status-moderate/60",
                      ].join(" ")}
                    >
                      <span
                        className={`absolute inset-y-0 left-0 w-1 ${critical ? "bg-clay-alert" : "bg-status-moderate"}`}
                        aria-hidden="true"
                      />
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="truncate font-display text-[16px] font-semibold text-ink">
                            {alert.patient_name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              critical ? "bg-clay-alert text-on-accent" : "bg-status-moderate/15 text-status-moderate"
                            }`}
                          >
                            {alert.type}
                          </span>
                        </div>
                        <p className="text-[12.5px] font-semibold text-ink/90">{alert.title}</p>
                        <p className="line-clamp-3 text-[12px] leading-relaxed text-stone">{alert.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/doctor/patient/${alert.patient_id}`)}
                        className="vs-btn !justify-between !py-2 !text-xs"
                      >
                        Review patient
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* SCHEDULE */}
          <Panel
            icon={Clock}
            title="Today's schedule"
            right={
              <button
                type="button"
                onClick={() => navigate("/doctor/appointments")}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-[11.5px] font-semibold text-teal-deep hover:underline"
              >
                View all <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            }
          >
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-[72px]" />
                ))}
              </div>
            ) : todaysAppointments.length === 0 ? (
              <EmptyState icon={Clock} tone="muted" title="Nothing scheduled today" text="Your calendar is clear. New bookings will appear here." />
            ) : (
              <ol className="relative space-y-4 pl-7 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-gradient-to-b before:from-teal-deep/60 before:to-transparent">
                {todaysAppointments.map((apt) => {
                  const time = new Date(apt.date_time || apt.appointment_date || Date.now()).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <li key={apt.id} className="relative">
                      <span className="absolute -left-7 top-4 flex h-[19px] w-[19px] items-center justify-center rounded-full border border-teal-deep/50 bg-bg-mist">
                        <span className="h-2 w-2 rounded-full bg-teal-deep shadow-[0_0_10px_#8b5cf6]" />
                      </span>
                      <div className="rounded-2xl border border-hairline bg-white/[0.03] p-4 transition-colors hover:border-teal-deep/40">
                        <div className="flex items-center justify-between gap-3">
                          <span className="rounded-full bg-teal-deep/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-teal-deep">
                            {time}
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate(`/doctor/patient/${apt.patient_id}`)}
                            className="flex items-center gap-1 font-mono text-[11px] font-semibold text-stone transition-colors hover:text-teal-deep"
                          >
                            Open <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-2 font-display text-[15px] font-semibold text-ink">{apt.patient_name}</p>
                        <p className="mt-0.5 text-[12.5px] text-stone">{apt.reason}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        </div>

        {/* Footer strip: consultations total */}
        {!loading && data && (
          <div className="vs-card flex flex-wrap items-center justify-between gap-3 !rounded-2xl px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pulse-cyan/10 text-pulse-cyan">
                <Activity className="h-[18px] w-[18px]" strokeWidth={1.9} />
              </span>
              <p className="text-[13px] text-ink/80">
                <span className="font-display text-lg font-semibold text-ink">{data.total_consultations}</span>{" "}
                consultations completed across your panel
              </p>
            </div>
            <button type="button" onClick={() => navigate("/doctor/analytics")} className="vs-btn-ghost !py-2 !text-xs">
              View analytics <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
