import React, { useCallback, useEffect, useState } from "react";
import { Pill, StickyNote, User, Stethoscope, RefreshCw } from "lucide-react";
import {
  addCareRecord,
  fetchCareRecords,
  updateCareRecord,
  type CareRecord,
  type CareRecordType,
} from "@/services/clinicalService";

interface Props {
  /** Patient DB id for doctors; "me" for the signed-in patient. */
  patientId: string;
  role: "doctor" | "patient";
  /** Patient view of one doctor: show only what that doctor authored. */
  doctorId?: string;
}

const TYPE_LABEL: Record<CareRecordType, string> = {
  prescription: "Prescription",
  doctor_note: "Doctor note",
  diet_advice: "Diet advice",
  follow_up: "Follow-up",
  medication_log: "Dose log",
  self_reported_med: "Medicine (self-reported)",
  condition: "Condition",
  allergy: "Allergy",
  symptom: "Symptom",
  vital: "Vital",
};

const PATIENT_ADDABLE: CareRecordType[] = ["self_reported_med", "symptom", "condition", "allergy", "vital"];

function str(v: unknown): string {
  return v === null || v === undefined ? "" : String(v);
}

function summarize(r: CareRecord): { title: string; detail: string } {
  const p = r.payload;
  switch (r.type) {
    case "prescription":
      return {
        title: str(p.medication_name),
        detail: [p.dosage, p.frequency, p.duration_days ? `${p.duration_days} days` : "", p.instructions]
          .map(str).filter(Boolean).join(" · "),
      };
    case "doctor_note":
      return { title: str(p.diagnosis) || "Consultation note", detail: str(p.notes) };
    case "diet_advice":
      return { title: "Diet recommendations", detail: Array.isArray(p.recommendations) ? p.recommendations.join(", ") : str(p.recommendations) };
    case "follow_up":
      return { title: `Follow-up on ${str(p.date)}`, detail: "" };
    case "medication_log":
      return { title: `${str(p.medication_name)} — ${str(p.status)}`, detail: [p.dosage, p.notes].map(str).filter(Boolean).join(" · ") };
    case "vital":
      return { title: str(p.name) || "Vital", detail: [p.value, p.unit].map(str).filter(Boolean).join(" ") };
    default:
      return { title: str(p.name), detail: [p.dosage, p.reaction, p.severity, p.note].map(str).filter(Boolean).join(" · ") };
  }
}

const DOCTOR_TYPES: CareRecordType[] = ["prescription", "doctor_note", "diet_advice", "follow_up"];

export const SharedRecordsPanel: React.FC<Props> = ({ patientId, role, doctorId }) => {
  const [records, setRecords] = useState<CareRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [newType, setNewType] = useState<CareRecordType>(role === "doctor" ? "doctor_note" : "self_reported_med");
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await fetchCareRecords(patientId);
      setRecords(Array.isArray(data) ? data : []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load shared records");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 20000); // pick up the other side's changes
    return () => window.clearInterval(t);
  }, [load]);

  const doctorSide = records.filter((r) => DOCTOR_TYPES.includes(r.type) && (!doctorId || r.doctor_id === doctorId));
  const patientSide = records.filter((r) => !DOCTOR_TYPES.includes(r.type));

  async function toggle(r: CareRecord) {
    setBusy(true);
    try {
      await updateCareRecord(r.id, { status: r.status === "active" ? (r.type === "condition" || r.type === "symptom" ? "resolved" : "stopped") : "active" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const payload: Record<string, unknown> =
      newType === "doctor_note" ? { diagnosis: name.trim(), notes: detail.trim() }
      : newType === "prescription" ? { medication_name: name.trim(), dosage: detail.trim() }
      : newType === "diet_advice" ? { recommendations: [name.trim(), ...(detail.trim() ? [detail.trim()] : [])] }
      : newType === "vital" ? { name: name.trim(), value: detail.trim() }
      : { name: name.trim(), note: detail.trim() };
    setBusy(true);
    try {
      await addCareRecord(patientId, newType, payload);
      setName("");
      setDetail("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add record");
    } finally {
      setBusy(false);
    }
  }

  const canToggle = (r: CareRecord) =>
    r.type !== "medication_log" && (role === "doctor" || r.created_by_role === "patient");

  const renderRow = (r: CareRecord) => {
    const s = summarize(r);
    return (
      <li key={r.id} className="flex items-start justify-between gap-3 rounded-xl border border-hairline bg-bg-mist p-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-wider text-stone">
            {TYPE_LABEL[r.type]} · by {r.created_by_role} · {new Date(r.updated_at).toLocaleDateString()}
            {r.version > 1 && ` · edited v${r.version}`}
          </p>
          <p className={`mt-0.5 text-sm font-semibold ${r.status === "active" ? "text-ink" : "text-stone line-through"}`}>
            {s.title}
          </p>
          {s.detail && <p className="mt-0.5 text-xs text-stone">{s.detail}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {r.status !== "active" && (
            <span className="rounded-full border border-hairline px-2 py-0.5 font-mono text-[10px] uppercase text-stone">{r.status}</span>
          )}
          {canToggle(r) && (
            <button
              disabled={busy}
              onClick={() => toggle(r)}
              className="rounded-lg border border-hairline px-2.5 py-1 font-mono text-[10px] text-stone transition-colors hover:border-teal-deep hover:text-teal-deep disabled:opacity-50"
            >
              {r.status === "active" ? (r.type === "condition" || r.type === "symptom" ? "Resolve" : "Stop") : "Resume"}
            </button>
          )}
        </div>
      </li>
    );
  };

  const addable = role === "doctor" ? (["doctor_note", "prescription", "diet_advice", ...PATIENT_ADDABLE] as CareRecordType[]) : PATIENT_ADDABLE;

  return (
    <section className="vs-card space-y-5 p-6">
      <div className="flex items-center justify-between border-b border-hairline pb-3">
        <div>
          <h2 className="font-display text-lg tracking-tight text-ink">Shared care record</h2>
          <p className="text-xs text-stone">
            One record, kept in sync between {role === "doctor" ? "you and the patient" : "you and your doctor"}.
          </p>
        </div>
        <button onClick={load} aria-label="Refresh" className="rounded-lg p-2 text-stone hover:text-ink">
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {error && <p className="font-mono text-xs text-clay-alert">{error}</p>}

      {loading ? (
        <p className="font-mono text-xs text-stone">Loading shared record…</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-2">
            <p className="vs-eyebrow flex items-center gap-2 !text-[10px]">
              <Stethoscope className="h-3.5 w-3.5 text-teal-deep" /> From the doctor
              {role === "doctor" ? <Pill className="h-3 w-3" /> : null}
            </p>
            <ul className="space-y-2">
              {doctorSide.length ? doctorSide.map(renderRow) : <li className="font-mono text-xs italic text-stone">Nothing yet.</li>}
            </ul>
          </div>
          <div className="space-y-2">
            <p className="vs-eyebrow flex items-center gap-2 !text-[10px]">
              <User className="h-3.5 w-3.5 text-pulse-cyan" /> From the patient
            </p>
            <ul className="space-y-2">
              {patientSide.length ? patientSide.map(renderRow) : <li className="font-mono text-xs italic text-stone">Nothing yet.</li>}
            </ul>
          </div>
        </div>
      )}

      <form onSubmit={add} className="grid grid-cols-1 gap-2 border-t border-hairline pt-4 sm:grid-cols-[230px_1fr_1fr_auto]">
        <select value={newType} onChange={(e) => setNewType(e.target.value as CareRecordType)} className="vs-input">
          {addable.map((t) => (
            <option key={t} value={t}>{TYPE_LABEL[t]}</option>
          ))}
        </select>
        <input
          className="vs-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={newType === "doctor_note" ? "Diagnosis / title" : newType === "vital" ? "e.g. Blood pressure" : "Name"}
        />
        <input
          className="vs-input"
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder={newType === "doctor_note" ? "Notes" : newType === "vital" ? "Value" : "Dosage / details"}
        />
        <button type="submit" disabled={busy || !name.trim()} className="vs-btn disabled:opacity-50">
          <StickyNote className="h-4 w-4" /> Add
        </button>
      </form>
    </section>
  );
};
