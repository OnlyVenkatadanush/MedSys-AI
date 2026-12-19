import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, SectionCard, StatTile } from "@/components/profile/ProfileUI";
import {
  Stethoscope,
  Building2,
  Award,
  Calendar,
  Phone,
  Mail,
  Users,
  FileCheck,
  AlertTriangle,
  Activity,
  Edit3,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  X,
  Save,
  BarChart3,
} from "lucide-react";

export interface DoctorProfileData {
  fullName: string;
  title: string;
  specialty: string;
  licenseNumber: string;
  hospital: string;
  experienceYears: number;
  email: string;
  phone: string;
  consultationHours: string;
  bio: string;
  specializations: string[];
  boardCertifications: string[];
}

export const DEFAULT_DOCTOR_PROFILE: DoctorProfileData = {
  fullName: "Dr. Sarah Smith",
  title: "Senior Cardiologist & Clinical Lead",
  specialty: "Cardiology & Internal Medicine",
  licenseNumber: "NMC-89241-IN",
  hospital: "Apollo Medical Center & MedSys Virtual Clinic",
  experienceYears: 12,
  email: "dr.sarah.smith@medsys.ai",
  phone: "+1 (555) 234-5678",
  consultationHours: "Mon - Fri: 09:00 AM - 05:00 PM",
  bio: "Board-certified physician specializing in interventional cardiology, cardiovascular risk reduction, and AI-assisted clinical decision support.",
  specializations: [
    "Interventional Cardiology",
    "Hypertension & Risk Reduction",
    "Electrocardiography (ECG)",
    "Emergency Clinical Triage",
    "Pharmacotherapy & Med Safety",
  ],
  boardCertifications: [
    "American Board of Internal Medicine (ABIM)",
    "Fellow of the American College of Cardiology (FACC)",
    "National Board of Medical Examiners (NBME)",
  ],
};

export interface DoctorProfileStats {
  activePatients: number;
  totalConsultations: number;
  pendingLabReviews: number;
  activeAlerts: number;
}

interface DoctorProfileViewProps {
  doctorData: DoctorProfileData;
  clerkUser?: {
    fullName?: string | null;
    primaryEmailAddress?: { emailAddress: string } | null;
    imageUrl?: string;
  } | null;
  onUpdateDoctor: (updated: DoctorProfileData) => void;
  stats?: DoctorProfileStats | null;
}

export const DoctorProfileView: React.FC<DoctorProfileViewProps> = ({
  doctorData,
  clerkUser,
  onUpdateDoctor,
  stats,
}) => {
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState<DoctorProfileData>(doctorData);

  const displayName = clerkUser?.fullName || doctorData.fullName;
  const displayEmail = clerkUser?.primaryEmailAddress?.emailAddress || doctorData.email;

  const initials =
    displayName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "DR";

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDoctor(formData);
    setEditing(false);
  };

  const info = [
    { icon: Stethoscope, label: "Primary specialty", value: doctorData.specialty },
    { icon: Building2, label: "Hospital affiliation", value: doctorData.hospital },
    { icon: Award, label: "Clinical experience", value: `${doctorData.experienceYears} years of active practice` },
    { icon: Calendar, label: "Consultation hours", value: doctorData.consultationHours },
    { icon: Mail, label: "Professional email", value: displayEmail, mono: true },
    { icon: Phone, label: "Clinic phone", value: doctorData.phone, mono: true },
  ];

  const shortcuts = [
    { to: "/doctor/analytics", icon: BarChart3, label: "Analytics" },
    { to: "/doctor/patients", icon: Users, label: "My patients" },
    { to: "/doctor/copilot", icon: Activity, label: "Clinical copilot" },
  ];

  return (
    <div className="space-y-6 px-5 pb-20 pt-8 sm:px-8">
      {/* HERO */}
      <div className="vs-card relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-r from-pulse-cyan/20 via-teal-deep/15 to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-pulse-cyan/20 blur-3xl" aria-hidden="true" />

        <div className="relative flex flex-col gap-6 p-6 pt-10 sm:flex-row sm:items-end sm:justify-between sm:p-8 sm:pt-12">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
            <Avatar src={clerkUser?.imageUrl} name={displayName} initials={initials} size={104} />
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-deep/30 bg-teal-deep/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-teal-deep">
                <ShieldCheck className="h-3 w-3" /> Licensed doctor
              </span>
              <h1 className="mt-2 font-display text-[32px] font-bold leading-tight tracking-tight text-ink sm:text-[40px]">
                {displayName}
              </h1>
              <p className="mt-1 text-[15px] font-medium text-pulse">{doctorData.title}</p>
              <p className="mt-0.5 font-mono text-[12px] text-stone">
                {doctorData.hospital} · License {doctorData.licenseNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormData(doctorData);
              setEditing(true);
            }}
            className="vs-btn-ghost self-start active:scale-95 sm:self-auto"
          >
            <Edit3 className="h-4 w-4 text-teal-deep" />
            Edit profile
          </button>
        </div>

        <div className="relative flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-hairline bg-black/10 px-6 py-3.5 font-mono text-[11.5px] text-stone sm:px-8">
          <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-deep" /> Identity &amp; license verified</span>
          <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-indigo-thread" /> e-Prescribing authorised</span>
          <span className="flex items-center gap-2"><Activity className="h-4 w-4 text-pulse-cyan" /> HIPAA audit trail active</span>
        </div>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon={Users} label="Active patients" value={stats ? stats.activePatients : "—"} unit="assigned" accent="#34f5c5" />
        <StatTile icon={FileCheck} label="Consultations" value={stats ? stats.totalConsultations : "—"} unit="cases" accent="#818cf8" />
        <StatTile icon={Activity} label="Lab reviews" value={stats ? stats.pendingLabReviews : "—"} unit="pending" accent="#fbbf24" />
        <StatTile icon={AlertTriangle} label="Triage alerts" value={stats ? stats.activeAlerts : "—"} unit="active" accent="#ff6b5e" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <SectionCard title="Practice information" icon={Stethoscope}>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {info.map((row) => (
                <div key={row.label} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-deep/10 text-teal-deep">
                    <row.icon className="h-4 w-4" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <p className="vs-eyebrow !text-[10px]">{row.label}</p>
                    <p className={`mt-0.5 break-words text-[14px] text-ink ${row.mono ? "font-mono text-[13px]" : "font-medium"}`}>
                      {row.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 border-t border-hairline pt-5">
              <p className="vs-eyebrow !text-[10px]">Clinical profile &amp; bio</p>
              <p className="mt-2 text-[14px] leading-relaxed text-ink/80">{doctorData.bio}</p>
            </div>
          </SectionCard>

          <SectionCard title="Specialised clinical focus" icon={Award} count={doctorData.specializations.length} countLabel="areas">
            <div className="flex flex-wrap gap-2.5">
              {doctorData.specializations.map((spec, idx) => (
                <span
                  key={idx}
                  className="rounded-full border border-teal-deep/25 bg-teal-deep/[0.07] px-3.5 py-1.5 text-[13px] font-medium text-ink transition-all hover:border-teal-deep/60 hover:bg-teal-deep/15"
                >
                  {spec}
                </span>
              ))}
            </div>
          </SectionCard>
        </div>

        <div className="flex flex-col gap-6">
          <SectionCard title="Board certifications" icon={FileCheck} count={doctorData.boardCertifications.length} countLabel="held">
            <div className="space-y-3.5">
              {doctorData.boardCertifications.map((cert, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-deep" />
                  <p className="text-[13px] font-medium leading-snug text-ink/90">{cert}</p>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Shortcuts" icon={ExternalLink}>
            <div className="space-y-2.5">
              {shortcuts.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  className="group flex items-center justify-between rounded-xl border border-hairline bg-white/[0.02] p-3.5 text-[13px] font-semibold text-ink transition-all hover:border-teal-deep/50 hover:bg-teal-deep/10"
                >
                  <span className="flex items-center gap-2.5">
                    <l.icon className="h-4 w-4 text-teal-deep" />
                    {l.label}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-stone transition-transform group-hover:translate-x-0.5 group-hover:text-teal-deep" />
                </Link>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>

      {/* EDIT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="vs-card max-h-[90vh] w-full max-w-xl space-y-6 overflow-y-auto !bg-surface-card p-6 shadow-[0_40px_100px_-20px_rgb(0,0,0,0.9)]">
            <div className="flex items-center justify-between border-b border-hairline pb-4">
              <h3 className="font-display text-xl font-semibold text-ink">Edit doctor profile</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-stone transition-colors hover:bg-white/5 hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="vs-label">Full name &amp; title</label>
                <input type="text" required value={formData.fullName} onChange={(e) => setFormData({ ...formData, fullName: e.target.value })} className="vs-input" />
              </div>
              <div>
                <label className="vs-label">Professional title</label>
                <input type="text" required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="vs-input" />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="vs-label">Primary specialty</label>
                  <input type="text" required value={formData.specialty} onChange={(e) => setFormData({ ...formData, specialty: e.target.value })} className="vs-input" />
                </div>
                <div>
                  <label className="vs-label">Medical license number</label>
                  <input type="text" required value={formData.licenseNumber} onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })} className="vs-input" />
                </div>
              </div>
              <div>
                <label className="vs-label">Hospital / clinic affiliation</label>
                <input type="text" required value={formData.hospital} onChange={(e) => setFormData({ ...formData, hospital: e.target.value })} className="vs-input" />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="vs-label">Years of experience</label>
                  <input type="number" required min={0} value={formData.experienceYears} onChange={(e) => setFormData({ ...formData, experienceYears: Number(e.target.value) })} className="vs-input" />
                </div>
                <div>
                  <label className="vs-label">Contact phone</label>
                  <input type="text" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className="vs-input" />
                </div>
              </div>
              <div>
                <label className="vs-label">Consultation hours</label>
                <input type="text" value={formData.consultationHours} onChange={(e) => setFormData({ ...formData, consultationHours: e.target.value })} className="vs-input" />
              </div>
              <div>
                <label className="vs-label">Clinical biography</label>
                <textarea rows={3} value={formData.bio} onChange={(e) => setFormData({ ...formData, bio: e.target.value })} className="vs-input resize-none" />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-hairline pt-5">
                <button type="button" onClick={() => setEditing(false)} className="vs-btn-ghost">
                  Cancel
                </button>
                <button type="submit" className="vs-btn">
                  <Save className="h-4 w-4" /> Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
