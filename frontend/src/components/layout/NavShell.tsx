import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { UserButton, useClerk, useUser } from "@clerk/clerk-react";
import {
  Home as HomeIcon,
  MessageSquare,
  MapPinned,
  FolderOpen,
  UserRound,
  Users,
  BarChart3,
  LogOut,
  Calendar,
  Sparkles,
  Search,
  Stethoscope,
  ArrowLeftRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getActiveRoleOverride, setActiveRoleOverride, setDemoAuthenticated } from "@/services/client";
import { CommandPalette } from "@/components/CommandPalette";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SyncField } from "@/components/SyncField";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const DOCTOR_NAV_ITEMS: NavItem[] = [
  { to: "/doctor/dashboard", label: "Dashboard", icon: HomeIcon },
  { to: "/doctor/patients", label: "Patients", icon: Users },
  { to: "/doctor/copilot", label: "Clinical Copilot", icon: Sparkles },
  { to: "/doctor/appointments", label: "Appointments", icon: Calendar },
  { to: "/profile", label: "Profile", icon: UserRound },
];

const PATIENT_NAV_ITEMS: NavItem[] = [
  { to: "/home", label: "Home", icon: HomeIcon },
  { to: "/chat", label: "Chat", icon: MessageSquare },
  { to: "/patient/doctors", label: "Doctors", icon: Stethoscope },
  { to: "/find-care", label: "FindCare", icon: MapPinned },
  { to: "/mydata", label: "MyData", icon: FolderOpen },
  { to: "/profile", label: "Profile", icon: UserRound },
];

export function NavShell() {
  const { user, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const navigate = useNavigate();
  const activeRoleOverride = getActiveRoleOverride();

  // The portal chosen after sign-in (set by ProtectedLayout) wins; Clerk metadata is only a fallback.
  const userRole: "doctor" | "patient" =
    activeRoleOverride ||
    (user?.publicMetadata?.role as "doctor" | "patient") ||
    (user?.unsafeMetadata?.role as "doctor" | "patient") ||
    "doctor";

  const isDoctor = userRole === "doctor";
  const navItems = isDoctor ? DOCTOR_NAV_ITEMS : PATIENT_NAV_ITEMS;

  const handleSignOut = async () => {
    try {
      if (isSignedIn) {
        await signOut();
      }
    } finally {
      setActiveRoleOverride(null);
      setDemoAuthenticated(false);
      try {
        localStorage.removeItem("medsys_role");
        sessionStorage.removeItem("medsys_portal_choice");
      } catch {}
      navigate("/", { replace: true });
    }
  };

  return (
    <div className="relative min-h-dvh bg-transparent text-ink font-sans">
      <SyncField intensity={0.4} />
      <CommandPalette />

      {/* Full-width top bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-hairline bg-bg-mist/75 backdrop-blur-xl">
        <div className="flex h-full w-full items-center gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex shrink-0 items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-deep via-pulse-cyan to-amber shadow-[0_0_28px_-8px_rgb(255_107_129/0.8)]">
              <Mark />
            </span>
            <span className="hidden font-display text-lg font-semibold tracking-tight sm:inline">
              MedSys <span className="font-sans text-[11px] font-semibold tracking-wider text-amber">AI</span>
            </span>
            <span className="vs-trace hidden items-center gap-2 rounded-full border border-hairline bg-white/[0.04] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-stone md:inline-flex">
              <span className={`h-1.5 w-1.5 rounded-full ${isDoctor ? "bg-teal-deep" : "bg-amber"} animate-pulse`} />
              {isDoctor ? "Doctor" : "Patient"}
            </span>
          </div>

          {/* Primary navigation */}
          <nav aria-label="Primary" className="hidden flex-1 items-center justify-center gap-1.5 lg:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to !== "/patient/dashboard"}
                className={({ isActive }) =>
                  [
                    "vs-trace relative flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors duration-150",
                    isActive
                      ? "border-teal-deep/40 bg-gradient-to-r from-teal-deep/25 via-pulse-cyan/10 to-amber/10 text-ink"
                      : "border-transparent text-stone hover:text-ink",
                  ].join(" ")
                }
              >
                <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="flex-1 lg:hidden" />

          {/* Account */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }))}
              title="Search (Ctrl K)"
              className="vs-btn-ghost !hidden !rounded-full !px-3 !py-2 xl:!inline-flex"
            >
              <Search className="h-4 w-4" strokeWidth={1.8} />
              <span className="font-mono text-[10px] text-stone">Ctrl K</span>
            </button>
            <div className="mr-1 hidden items-center gap-2.5 pl-2 2xl:flex">
              <div className="flex flex-col text-right leading-tight">
                <span className="max-w-[160px] truncate text-[12px] font-medium text-ink">{user?.fullName || (isDoctor ? "Doctor" : "Patient")}</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-stone">{isDoctor ? "Licensed doctor" : "Patient account"}</span>
              </div>
            </div>
            {isSignedIn && <UserButton afterSignOutUrl="/" />}
            <button
              type="button"
              onClick={() => navigate("/choose-portal")}
              title="Switch portal or add a profile"
              className="vs-trace flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-stone transition-colors hover:text-ink"
            >
              <ArrowLeftRight className="h-4 w-4" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="vs-trace flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-stone transition-colors hover:text-clay-alert"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 w-full min-w-0 pb-24 lg:pb-0">
        <ErrorBoundary fallbackTitle="View Navigation Error">
          <Outlet />
        </ErrorBoundary>
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Primary mobile"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-hairline bg-bg-mist/90 backdrop-blur-xl lg:hidden"
      >
        {navItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              [
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] transition-colors duration-150",
                isActive ? "text-teal-deep font-semibold" : "text-stone",
              ].join(" ")
            }
          >
            <item.icon className="h-[19px] w-[19px]" strokeWidth={1.8} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function Mark() {
  return (
    <svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M5 17h5l3-7 5 13 3-6h6" stroke="#1a0b2e" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
