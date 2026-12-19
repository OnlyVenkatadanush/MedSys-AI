import { formatAppointment } from "@/lib/appointmentDate";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Mail, Phone, Clock, CalendarPlus, Award, UserMinus } from "lucide-react";
import { SharedRecordsPanel } from "@/components/SharedRecordsPanel";
import { fetchMyDoctor, type MyDoctor } from "@/services/clinicalService";

export function initials(name: string): string {
  return name.replace(/^Dr\.?\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0] || "").join("").toUpperCase() || "?";
}

/** Everything shared with one linked doctor: profile, the two-way shared record, appointments. */
export const DoctorDetailView: React.FC<{ id: string; onUnlink: (d: MyDoctor) => void }> = ({ id, onUnlink }) => {
  const [doctor, setDoctor] = useState<MyDoctor | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setDoctor(null);
    fetchMyDoctor(id)
      .then((d) => { setDoctor(d); setError(""); })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load this doctor"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="font-mono text-sm text-stone">Loading…</p>;
  if (error || !doctor) return <p className="font-mono text-sm text-clay-alert">{error || "Doctor not found"}</p>;

  const appts = doctor.appointments ?? [];

  return (
    <div className="space-y-6">
      <section className="vs-card grid grid-cols-1 gap-6 p-6 lg:grid-cols-[auto_1fr_1fr]">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-deep to-pulse-cyan font-display text-2xl font-bold text-on-accent">
          {initials(doctor.name)}
        </div>
        <div className="space-y-2 text-sm text-ink">
          <p className="font-display text-xl font-semibold">{doctor.name}</p>
          {(doctor.title || doctor.specialization) && <p className="font-semibold">{doctor.title || doctor.specialization}</p>}
          {doctor.hospital_name && <p className="flex items-center gap-2 text-stone"><Building2 className="h-4 w-4" /> {doctor.hospital_name}</p>}
          {doctor.email && <p className="flex items-center gap-2 text-stone"><Mail className="h-4 w-4" /> {doctor.email}</p>}
          {doctor.phone && <p className="flex items-center gap-2 text-stone"><Phone className="h-4 w-4" /> {doctor.phone}</p>}
          {doctor.consultation_hours && <p className="flex items-center gap-2 text-stone"><Clock className="h-4 w-4" /> {doctor.consultation_hours}</p>}
          {doctor.experience_years ? <p className="flex items-center gap-2 text-stone"><Award className="h-4 w-4" /> {doctor.experience_years} years of experience</p> : null}
        </div>
        <div className="space-y-3">
          {doctor.bio && <p className="text-sm leading-relaxed text-stone">{doctor.bio}</p>}
          {doctor.specializations.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {doctor.specializations.map((s) => <span key={s} className="vs-chip">{s}</span>)}
            </div>
          )}
          {doctor.linked_since && (
            <p className="font-mono text-[11px] text-stone">In your care team since {new Date(doctor.linked_since).toLocaleDateString()}</p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <Link to={`/patient/appointments?doctor=${doctor.id}`} className="vs-btn"><CalendarPlus className="h-4 w-4" /> Book appointment</Link>
            <button onClick={() => onUnlink(doctor)} className="vs-btn-ghost"><UserMinus className="h-4 w-4" /> Stop sharing</button>
          </div>
        </div>
      </section>

      <SharedRecordsPanel patientId="me" role="patient" doctorId={doctor.id} />

      <section className="vs-card space-y-3 p-6">
        <h2 className="font-display text-lg tracking-tight text-ink">Appointments with {doctor.name}</h2>
        {appts.length === 0 ? (
          <p className="font-mono text-xs italic text-stone">No appointments yet.</p>
        ) : (
          <ul className="space-y-2">
            {appts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-bg-mist p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{a.reason || "Consultation"}</p>
                  <p className="font-mono text-[11px] text-stone">{formatAppointment(a.appointment_date)}</p>
                </div>
                <span className="vs-chip uppercase">{a.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
