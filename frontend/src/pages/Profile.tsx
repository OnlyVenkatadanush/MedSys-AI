import { useEffect, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import {
  Pencil,
  Droplets,
  CalendarDays,
  Scale,
  Ruler,
  Gauge,
  Pill,
  ClipboardList,
  PhoneCall,
  Copy,
  Check,
  TriangleAlert,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Avatar, BmiGauge, EmptyNote, SectionCard, StatTile, bmiCategory } from "@/components/profile/ProfileUI";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { DoctorProfileView, DEFAULT_DOCTOR_PROFILE } from "@/components/profile/DoctorProfileView";
import type { DoctorProfileData, DoctorProfileStats } from "@/components/profile/DoctorProfileView";
import { LoadError } from "@/components/LoadError";
import { getDoctorProfile, getProfile, saveDoctorProfile, saveProfile } from "@/services/profile";
import { getActiveRoleOverride } from "@/services/client";
import { fetchCommandCenter } from "@/services/clinicalService";
import type { ProfileInput } from "@/services/profile";
import type { ProfileRecord } from "@/types";

export default function Profile() {
  const { user } = useUser();
  const activeRoleOverride = getActiveRoleOverride();

  const userRole: "doctor" | "patient" =
    (user?.publicMetadata?.role as "doctor" | "patient") ||
    (user?.unsafeMetadata?.role as "doctor" | "patient") ||
    (activeRoleOverride as "doctor" | "patient") ||
    "doctor";

  const isDoctor = userRole === "doctor";

  const [profile, setProfile] = useState<ProfileRecord | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);

  const [doctorProfile, setDoctorProfile] = useState<DoctorProfileData>({
    ...DEFAULT_DOCTOR_PROFILE,
    fullName: user?.fullName || DEFAULT_DOCTOR_PROFILE.fullName,
    email: user?.primaryEmailAddress?.emailAddress || DEFAULT_DOCTOR_PROFILE.email,
  });
  const [doctorStats, setDoctorStats] = useState<DoctorProfileStats | null>(null);

  const handleUpdateDoctor = async (updated: DoctorProfileData) => {
    setDoctorProfile(updated);
    try {
      await saveDoctorProfile(updated);
    } catch {
      setError("Couldn't save your profile — try again.");
    }
  };

  useEffect(() => {
    if (isDoctor) return;
    let active = true;
    setLoadError(false);
    getProfile()
      .then((p) => {
        if (!active) return;
        setProfile(p);
        setEditing(!p);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [retryKey, isDoctor]);

  useEffect(() => {
    if (!isDoctor) return;
    let active = true;
    const fallback: DoctorProfileData = {
      ...DEFAULT_DOCTOR_PROFILE,
      fullName: user?.fullName || DEFAULT_DOCTOR_PROFILE.fullName,
      email: user?.primaryEmailAddress?.emailAddress || DEFAULT_DOCTOR_PROFILE.email,
    };
    getDoctorProfile(fallback)
      .then((p) => {
        if (active) setDoctorProfile(p);
      })
      .catch(() => {
        if (active) setDoctorProfile(fallback);
      });
    fetchCommandCenter()
      .then((cc) => {
        if (!active) return;
        setDoctorStats({
          activePatients: cc.total_patients,
          totalConsultations: cc.total_consultations,
          pendingLabReviews: cc.pending_labs_count,
          activeAlerts: cc.active_alerts_count,
        });
      })
      .catch(() => {
        if (active) setDoctorStats(null);
      });
    return () => {
      active = false;
    };
  }, [isDoctor]);

  async function handleSave(input: ProfileInput) {
    setSaving(true);
    setError(null);
    try {
      const saved = await saveProfile(input);
      setProfile(saved);
      setEditing(false);
    } catch {
      setError("Couldn't save your profile — try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleCopyPhone(phone: string) {
    navigator.clipboard.writeText(phone);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // RENDER DOCTOR PROFILE
  if (isDoctor) {
    return (
      <div className="w-full pt-6">
        <PageHeader
          eyebrow="Doctor Credentials & Practice Passport"
          title="Clinical Profile"
          meta="Authorized Clinician Account • Active e-Prescribe Status"
        />
        <DoctorProfileView
          doctorData={doctorProfile}
          clerkUser={user}
          onUpdateDoctor={handleUpdateDoctor}
          stats={doctorStats}
        />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-6 px-5 pt-12 sm:px-8" aria-busy="true" aria-label="Loading profile">
        <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
        <div className="h-14 w-96 max-w-full animate-pulse rounded-xl bg-white/10" />
        <div className="h-44 animate-pulse rounded-3xl bg-white/[0.06]" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/[0.06]" />
          ))}
        </div>
      </div>
    );
  }

  if (editing) {
    return (
      <div className="pb-20">
        <PageHeader
          eyebrow="Patient Medical Passport"
          title="Edit Health Profile"
        />
        <div className="w-full px-5 sm:px-8">
          <ProfileForm
            initial={profile}
            saving={saving}
            error={error}
            onCancel={() => setEditing(false)}
            onSave={handleSave}
          />
        </div>
      </div>
    );
  }

  const heightM = (profile.heightCm || 0) / 100;
  const bmiValue =
    profile.bmi && profile.bmi > 0
      ? profile.bmi
      : heightM > 0 && profile.weightKg
        ? profile.weightKg / (heightM * heightM)
        : 0;
  const bmiCat = bmiCategory(bmiValue);

  const rawName = profile?.fullName?.trim();
  const isGeneric = !rawName || rawName.toLowerCase() === "patient";
  const displayName =
    (!isGeneric ? rawName : "") ||
    user?.fullName ||
    (user?.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : "") ||
    "Your profile";

  const initials =
    displayName
      .split(" ")
      .map((n) => n[0])
      .filter(Boolean)
      .join("")
      .substring(0, 2)
      .toUpperCase() || "ME";

  const validMedications = (profile.medications || []).filter(
    (m) => m && m.name && m.name.trim() !== "..." && m.name.trim() !== "",
  );
  const contact = profile.emergencyContact;
  const dash = (v: number | undefined | null) => (v ? v : "—");

  return (
    <div className="pb-20">
      <PageHeader
        eyebrow="Patient medical passport"
        title="Health Profile"
        action={
          <button type="button" onClick={() => setEditing(true)} className="vs-btn-ghost active:scale-95">
            <Pencil className="h-4 w-4 text-teal-deep" strokeWidth={2} />
            Edit record
          </button>
        }
      />

      <div className="w-full space-y-6 px-5 pt-8 sm:px-8">
        {/* PASSPORT HERO */}
        <div className="vs-card relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-r from-teal-deep/25 via-pulse-cyan/15 to-transparent"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-teal-deep/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-6 p-6 pt-10 sm:flex-row sm:items-end sm:justify-between sm:p-8 sm:pt-12">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
              <Avatar src={user?.imageUrl} name={displayName} initials={initials} size={104} />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-deep/30 bg-teal-deep/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-teal-deep">
                  <ShieldCheck className="h-3 w-3" /> Patient
                </span>
                <h1 className="mt-2 font-display text-[32px] font-bold leading-tight tracking-tight text-ink sm:text-[40px]">
                  {displayName}
                </h1>
                <p className="mt-1 font-mono text-[13px] text-stone">
                  {profile.age ? `${profile.age} yrs` : "Age —"} · {profile.heightCm ? `${profile.heightCm} cm` : "Height —"} ·{" "}
                  {profile.weightKg ? `${profile.weightKg} kg` : "Weight —"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-3 rounded-2xl border border-clay-alert/30 bg-clay-alert/10 px-4 py-2.5">
                <Droplets className="h-5 w-5 text-clay-alert" strokeWidth={1.9} />
                <div>
                  <span className="vs-eyebrow block !text-[9.5px]">Blood group</span>
                  <span className="font-display text-[22px] font-bold leading-none text-clay-alert">
                    {profile.bloodGroup || "—"}
                  </span>
                </div>
              </div>
              <div
                className="flex items-center gap-3 rounded-2xl border px-4 py-2.5"
                style={{ borderColor: `${bmiCat.color}44`, background: `${bmiCat.color}12` }}
              >
                <Gauge className="h-5 w-5" strokeWidth={1.9} style={{ color: bmiCat.color }} />
                <div>
                  <span className="vs-eyebrow block !text-[9.5px]">BMI</span>
                  <span className="font-display text-[22px] font-bold leading-none" style={{ color: bmiCat.color }}>
                    {bmiValue > 0 ? bmiValue.toFixed(1) : "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* VITAL TILES */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile icon={CalendarDays} label="Age" value={dash(profile.age)} unit="yrs" accent="#8b5cf6" />
          <StatTile icon={Scale} label="Weight" value={dash(profile.weightKg)} unit="kg" accent="#8b5cf6" />
          <StatTile icon={Ruler} label="Height" value={dash(profile.heightCm)} unit="cm" accent="#8b5cf6" />
          <StatTile icon={Droplets} label="Blood" value={profile.bloodGroup || "—"} accent="#ff6b81" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            <SectionCard title="Body composition" icon={Gauge}>
              <BmiGauge bmi={bmiValue} />
            </SectionCard>

            <SectionCard
              title="Conditions & history"
              icon={ClipboardList}
              count={profile.conditions.length}
              countLabel="recorded"
            >
              {profile.conditions.length === 0 ? (
                <EmptyNote>No conditions recorded in your medical history.</EmptyNote>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {profile.conditions.map((condition, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-2 rounded-full border border-teal-deep/25 bg-teal-deep/[0.07] px-3.5 py-1.5 text-[13px] font-medium text-ink transition-all hover:border-teal-deep/60 hover:bg-teal-deep/15"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-teal-deep shadow-[0_0_8px_#8b5cf6]" />
                      {condition}
                    </span>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          <div className="flex flex-col gap-6">
            {/* SOS */}
            <SectionCard title="Emergency contact" icon={TriangleAlert} tone="alert">
              {contact?.name ? (
                <div>
                  <p className="font-display text-[22px] font-semibold leading-tight text-ink">{contact.name}</p>
                  <p className="mt-0.5 text-[12.5px] text-stone">{contact.relation || "Relation not set"}</p>

                  {contact.phone && (
                    <div className="mt-4 rounded-2xl border border-hairline bg-black/20 p-3.5">
                      <p className="font-mono text-[15px] font-medium text-ink">{contact.phone}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyPhone(contact.phone || "")}
                          className="vs-btn-ghost !px-3.5 !py-2 !text-xs active:scale-95"
                        >
                          {copied ? <Check className="h-3.5 w-3.5 text-teal-deep" /> : <Copy className="h-3.5 w-3.5" />}
                          {copied ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCallModal(true)}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-clay-alert px-4 py-2 text-xs font-bold text-on-accent shadow-[0_8px_24px_-8px_#ff6b81] transition-transform hover:-translate-y-0.5 active:scale-95"
                        >
                          <PhoneCall className="h-3.5 w-3.5" strokeWidth={2.3} />
                          Call SOS
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <EmptyNote>No emergency contact set.</EmptyNote>
              )}
            </SectionCard>

            {/* MEDICATIONS */}
            <SectionCard
              title="Active medications"
              icon={Pill}
              count={validMedications.length}
              countLabel="prescribed"
            >
              {validMedications.length === 0 ? (
                <EmptyNote>No active medications on record.</EmptyNote>
              ) : (
                <div className="flex flex-col gap-3">
                  {validMedications.map((m, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 rounded-2xl border border-hairline bg-white/[0.02] p-3.5 transition-all hover:border-teal-deep/40"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-deep/20 to-pulse-cyan/10 text-teal-deep">
                        <Pill className="h-[18px] w-[18px]" strokeWidth={1.9} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-ink">{m.name}</p>
                        <p className="truncate text-[12px] text-stone">{m.dosage || "As directed"}</p>
                      </div>
                      <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-teal-deep">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-deep" /> Active
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      </div>

      {/* CONFIRM EMERGENCY CALL */}
      {showCallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="vs-card w-full max-w-sm !border-clay-alert/40 !bg-surface-card p-6 shadow-[0_0_80px_-20px_#ff6b81]">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-clay-alert/15 text-clay-alert">
                <TriangleAlert className="h-5 w-5" strokeWidth={2} />
              </span>
              <h3 className="font-display text-lg font-semibold text-ink">Confirm emergency call</h3>
            </div>
            <p className="mb-6 text-[13px] leading-relaxed text-stone">
              Call <span className="font-semibold text-ink">{contact?.name || "your emergency contact"}</span> (
              {contact?.relation || "Contact"}) at{" "}
              <span className="font-mono font-medium text-ink">{contact?.phone || ""}</span>?
            </p>
            <div className="flex items-center justify-end gap-3">
              <button type="button" onClick={() => setShowCallModal(false)} className="vs-btn-ghost active:scale-95">
                Cancel
              </button>
              <a
                href={`tel:${contact?.phone || ""}`}
                onClick={() => setShowCallModal(false)}
                className="inline-flex items-center gap-2 rounded-full bg-clay-alert px-5 py-2.5 text-[13px] font-bold text-on-accent shadow-[0_8px_24px_-8px_#ff6b81] transition-transform hover:-translate-y-0.5 active:scale-95"
              >
                <PhoneCall className="h-4 w-4" strokeWidth={2.3} />
                Confirm &amp; call
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
