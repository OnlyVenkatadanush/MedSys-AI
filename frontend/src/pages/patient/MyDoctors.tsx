import { formatAppointment } from "@/lib/appointmentDate";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Search, Stethoscope, Building2, Pill, CalendarClock, ChevronRight, ArrowLeft, UserPlus, Award } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import {
  fetchDoctorDirectory,
  fetchMyDoctors,
  linkDoctor,
  unlinkDoctor,
  type DirectoryDoctor,
  type MyDoctor,
} from "@/services/clinicalService";
import { DoctorDetailView, initials } from "./DoctorDetail";

/** Doctors page: every registered doctor as a card; click one to open their page. */
export const MyDoctors: React.FC = () => {
  const { id: selectedId } = useParams();
  const navigate = useNavigate();

  const [all, setAll] = useState<DirectoryDoctor[]>([]);
  const [mine, setMine] = useState<MyDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [dir, team] = await Promise.all([fetchDoctorDirectory(""), fetchMyDoctors()]);
      setAll(dir);
      setMine(team);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load doctors");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const statsFor = (id: string) => mine.find((m) => m.id === id);

  // Doctors in the patient's team first, then everyone else alphabetically (server order).
  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (d: DirectoryDoctor) =>
      !q || [d.name, d.specialization, d.hospital_name].some((f) => (f || "").toLowerCase().includes(q));
    return [...all].filter(match).sort((a, b) => Number(b.linked) - Number(a.linked));
  }, [all, query]);

  async function addToTeam(d: DirectoryDoctor) {
    setBusy(true);
    try {
      await linkDoctor(d.id);
      await load();
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add this doctor");
    } finally {
      setBusy(false);
    }
  }

  async function stopSharing(d: MyDoctor) {
    if (!window.confirm(`Stop sharing your records with ${d.name}? They will no longer be able to see your data.`)) return;
    try {
      await unlinkDoctor(d.id);
      await load();
      navigate("/patient/doctors");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update your care team");
    }
  }

  // ---- A doctor's page ----
  if (selectedId) {
    const isMine = mine.some((m) => m.id === selectedId);
    const meta = all.find((d) => d.id === selectedId);
    return (
      <div className="space-y-6 pb-16">
        <PageHeader
          eyebrow="Your care team"
          title={meta?.name || "Doctor"}
          meta={meta ? [meta.specialization, meta.hospital_name].filter(Boolean).join(" • ") : undefined}
          action={
            <Link to="/patient/doctors" className="vs-btn-ghost"><ArrowLeft className="h-4 w-4" /> All doctors</Link>
          }
        />
        <div className="space-y-6 px-5 sm:px-8">
          {error && <p className="font-mono text-xs text-clay-alert">{error}</p>}
          {loading ? (
            <p className="font-mono text-sm text-stone">Loading…</p>
          ) : isMine ? (
            <DoctorDetailView id={selectedId} onUnlink={stopSharing} />
          ) : meta ? (
            <div className="vs-card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-deep to-pulse-cyan font-display text-xl font-bold text-on-accent">
                {initials(meta.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-semibold text-ink">{meta.name}</p>
                <p className="text-sm text-stone">{meta.specialization}</p>
                {meta.hospital_name && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-stone"><Building2 className="h-3.5 w-3.5" /> {meta.hospital_name}</p>
                )}
                <p className="mt-2 text-xs text-stone">
                  Adding this doctor lets them see your shared record and prescribe to you. You can stop sharing at any time.
                </p>
              </div>
              <button disabled={busy} onClick={() => addToTeam(meta)} className="vs-btn disabled:opacity-50">
                <UserPlus className="h-4 w-4" /> Add to my care team
              </button>
            </div>
          ) : (
            <p className="font-mono text-sm text-stone">This doctor could not be found.</p>
          )}
        </div>
      </div>
    );
  }

  // ---- All doctors ----
  return (
    <div className="space-y-8 pb-16">
      <PageHeader
        eyebrow="Your care team"
        title="Doctors"
        meta="Every doctor registered on MedSys. Open one to see — and update — everything shared between you. Changes sync across your Profile, Home, Chat and medication pages."
      />

      <div className="space-y-6 px-5 sm:px-8">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
          <input
            className="vs-input w-full !pl-10"
            placeholder="Search doctors by name, specialty or hospital…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search doctors"
          />
        </div>

        {error && <p className="font-mono text-xs text-clay-alert">{error}</p>}

        {loading ? (
          <p className="font-mono text-sm text-stone">Loading doctors…</p>
        ) : cards.length === 0 ? (
          <div className="vs-card p-10 text-center">
            <Stethoscope className="mx-auto mb-3 h-8 w-8 text-stone/60" />
            <p className="font-display text-lg text-ink">{query ? "No doctors match your search" : "No doctors yet"}</p>
            <p className="mt-1 text-sm text-stone">
              {query ? "Try a different name, specialty or hospital." : "No doctors have registered on this portal yet."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((d) => {
              const st = statsFor(d.id);
              return (
                <Link
                  key={d.id}
                  to={`/patient/doctors/${d.id}`}
                  className="vs-card group block p-6 transition-all hover:-translate-y-0.5 hover:!border-teal-deep/40"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-deep to-pulse-cyan font-display text-lg font-bold text-on-accent">
                      {initials(d.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg font-semibold text-ink">{d.name}</p>
                      <p className="truncate text-xs text-stone">{d.specialization || "Doctor"}</p>
                      {d.hospital_name && (
                        <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-stone">
                          <Building2 className="h-3.5 w-3.5 shrink-0" /> {d.hospital_name}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-stone transition-transform group-hover:translate-x-0.5 group-hover:text-teal-deep" />
                  </div>

                  {d.linked && st ? (
                    <>
                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-hairline bg-bg-mist p-3">
                          <p className="vs-eyebrow flex items-center gap-1.5 !text-[10px]"><Pill className="h-3 w-3" /> Active Rx</p>
                          <p className="mt-1 font-display text-2xl font-semibold text-ink">{st.active_prescriptions ?? 0}</p>
                        </div>
                        <div className="rounded-xl border border-hairline bg-bg-mist p-3">
                          <p className="vs-eyebrow flex items-center gap-1.5 !text-[10px]"><CalendarClock className="h-3 w-3" /> Next visit</p>
                          <p className="mt-1 text-sm font-semibold text-ink">
                            {formatAppointment(st.next_appointment, false)}
                          </p>
                        </div>
                      </div>
                      <p className="mt-4 flex items-center justify-between font-mono text-[11px] text-stone">
                        <span>{st.shared_records ?? 0} shared records</span>
                        <span className="vs-chip !text-[10px]">In your team</span>
                      </p>
                    </>
                  ) : (
                    <p className="mt-5 flex items-center justify-between font-mono text-[11px] text-stone">
                      <span className="flex items-center gap-1.5">
                        <Award className="h-3.5 w-3.5" />
                        {d.experience_years ? `${d.experience_years} yrs experience` : "Registered doctor"}
                      </span>
                      <span className="text-teal-deep">View &amp; connect →</span>
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
