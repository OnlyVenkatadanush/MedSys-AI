import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth, useClerk } from "@clerk/clerk-react";
import { AlertTriangle, LogOut, Stethoscope, User } from "lucide-react";
import { NavShell } from "@/components/layout/NavShell";
import { ProfileSetup } from "@/pages/auth/ProfileSetup";
import {
  API_BASE_URL,
  getActiveRoleOverride,
  isDemoAuthenticated,
  setActiveRoleOverride,
  setDemoAuthenticated,
} from "@/services/client";

type Role = "doctor" | "patient";

const DOCTOR_HOME = "/doctor/dashboard";
const PATIENT_HOME = "/home";
const homeFor = (r: Role) => (r === "doctor" ? DOCTOR_HOME : PATIENT_HOME);

// Routes that only make sense for one role (Home, Chat and MyData sit in the
// shared route group with no guard of their own).
function isPatientOnlyPath(pathname: string): boolean {
  return (
    pathname === "/home" ||
    pathname === "/chat" ||
    pathname === "/mydata" ||
    pathname === "/appointments" ||
    pathname.startsWith("/patient/")
  );
}

function isDoctorOnlyPath(pathname: string): boolean {
  return pathname.startsWith("/doctor/");
}

/** Remembers, for this browser tab only, which portal a dual-role account chose. */
const PORTAL_KEY = "medsys_portal_choice";
function chosenPortal(): Role | null {
  try {
    const v = sessionStorage.getItem(PORTAL_KEY);
    return v === "doctor" || v === "patient" ? v : null;
  } catch {
    return null;
  }
}
function rememberPortal(role: Role) {
  try {
    sessionStorage.setItem(PORTAL_KEY, role);
    localStorage.setItem("medsys_role", role);
  } catch {}
}

/**
 * The application shell, only for an authenticated visitor (a real Clerk
 * session). There is exactly one sign-in screen and no role is chosen before
 * it. After sign-in, GET /api/auth/me reports which profiles the account has:
 *
 *  - none        -> ProfileSetup asks "doctor or patient?" once and registers it
 *  - exactly one -> straight into that portal, no questions
 *  - both        -> asked which portal to open (once per browser tab)
 *
 * The account's role always comes from the backend, never from the client.
 */
export function ProtectedLayout() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { signOut } = useClerk();
  const navigate = useNavigate();
  const location = useLocation();

  const [checking, setChecking] = useState(true);
  const [checkFailed, setCheckFailed] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [hasProfile, setHasProfile] = useState(true);
  const [roles, setRoles] = useState<Role[]>([]);
  const [resolvedRole, setResolvedRole] = useState<Role | null>(null);
  const [needsChoice, setNeedsChoice] = useState(false);
  const [addRole, setAddRole] = useState<Role | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setChecking(false);
      return;
    }

    setChecking(true);
    setCheckFailed(null);
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const preferred = chosenPortal();
        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(preferred ? { "X-User-Role": preferred } : {}),
          },
        });
        if (cancelled) return;
        if (!res.ok) {
          // Never let an unverified account slip in without a MedSys record.
          setCheckFailed(`Could not verify your account (HTTP ${res.status}).`);
          return;
        }
        const data = await res.json();
        const have: Role[] = Array.isArray(data.roles)
          ? data.roles.filter((r: string) => r === "doctor" || r === "patient")
          : [];
        setRoles(have);
        setHasProfile(!!data.hasProfile);
        if (!data.hasProfile || have.length === 0) {
          setResolvedRole(null);
          setNeedsChoice(false);
          return;
        }
        if (have.length === 1) {
          setNeedsChoice(false);
          setResolvedRole(have[0]);
          setActiveRoleOverride(have[0]);
          rememberPortal(have[0]);
        } else if (preferred && have.includes(preferred)) {
          setNeedsChoice(false);
          setResolvedRole(preferred);
          setActiveRoleOverride(preferred);
        } else {
          setResolvedRole(null);
          setNeedsChoice(true);
        }
      } catch {
        if (!cancelled) setCheckFailed("Could not reach the MedSys server to verify your account.");
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // userId: re-check when the Clerk account changes without isSignedIn flipping.
  }, [isLoaded, isSignedIn, userId, retryTick]);

  // Demo-mode browsers (no Clerk session) have no /auth/me; the override is their identity.
  const effectiveRole: Role = resolvedRole ?? getActiveRoleOverride();

  const handleSignOut = async () => {
    try {
      await signOut();
    } finally {
      setActiveRoleOverride(null);
      setDemoAuthenticated(false);
      try {
        localStorage.removeItem("medsys_role");
        sessionStorage.removeItem(PORTAL_KEY);
      } catch {}
      navigate("/", { replace: true });
    }
  };

  const handleRegistered = (role: Role) => {
    setAddRole(null);
    setActiveRoleOverride(role);
    rememberPortal(role);
    setResolvedRole(role);
    setHasProfile(true);
    setNeedsChoice(false);
    setRetryTick((n) => n + 1); // re-verify with the server
    navigate(homeFor(role), { replace: true });
  };

  const choosePortal = (role: Role) => {
    setActiveRoleOverride(role);
    rememberPortal(role);
    setResolvedRole(role);
    setNeedsChoice(false);
    navigate(homeFor(role), { replace: true });
  };

  if (!isLoaded || checking) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-bg-mist font-mono text-xs text-stone">
        Loading your account…
      </div>
    );
  }

  if (!isSignedIn && !isDemoAuthenticated()) {
    return <Navigate to="/sign-in" replace />;
  }

  if (isSignedIn && checkFailed) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-bg-mist p-6 font-sans">
        <div className="w-full max-w-md space-y-5 rounded-2xl border border-clay-alert/30 bg-surface-card p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-clay-alert/10 text-clay-alert">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl text-ink">We couldn't finish signing you in</h1>
          <p className="text-sm text-stone leading-relaxed">{checkFailed} Your registration is not complete until this succeeds.</p>
          <div className="flex flex-col gap-2 pt-1">
            <button onClick={() => setRetryTick((n) => n + 1)} className="vs-btn justify-center">Try again</button>
            <button onClick={handleSignOut} className="vs-btn-ghost justify-center"><LogOut className="h-4 w-4" /> Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  // Registering a second profile on an existing account (from the portal chooser).
  if (isSignedIn && addRole) {
    return <ProfileSetup initialRole={addRole} onComplete={handleRegistered} />;
  }

  // New account: asked "doctor or patient?" exactly once, here.
  if (isSignedIn && !hasProfile) {
    return <ProfileSetup onComplete={handleRegistered} />;
  }

  // Portal chooser: accounts with both profiles, or anyone who opens /choose-portal.
  if (isSignedIn && (needsChoice || location.pathname === "/choose-portal")) {
    const missing = (["doctor", "patient"] as Role[]).filter((r) => !roles.includes(r));
    return (
      <div className="min-h-dvh flex items-center justify-center bg-bg-mist p-6 font-sans">
        <div className="w-full max-w-md space-y-5 rounded-2xl border border-hairline bg-surface-card p-8 shadow-sm">
          <div className="space-y-1 text-center">
            <h1 className="font-display text-xl text-ink">Which portal do you want to open?</h1>
            <p className="text-sm text-stone">Choose a portal, or add the profile you don't have yet.</p>
          </div>
          <div className="flex flex-col gap-2">
            {roles.map((r) => (
              <button key={r} onClick={() => choosePortal(r)} className="vs-btn justify-center">
                {r === "doctor" ? <Stethoscope className="h-4 w-4" /> : <User className="h-4 w-4" />}
                Continue as {r === "doctor" ? "Doctor" : "Patient"}
              </button>
            ))}
            {missing.map((r) => (
              <button key={r} onClick={() => setAddRole(r)} className="vs-btn-ghost justify-center">
                Add a {r === "doctor" ? "Doctor" : "Patient"} profile to this account
              </button>
            ))}
            <button onClick={handleSignOut} className="vs-btn-ghost justify-center"><LogOut className="h-4 w-4" /> Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  // Never render a patient-only page for a doctor, or the reverse.
  if (effectiveRole === "doctor" && isPatientOnlyPath(location.pathname)) {
    return <Navigate to={DOCTOR_HOME} replace />;
  }
  if (effectiveRole === "patient" && isDoctorOnlyPath(location.pathname)) {
    return <Navigate to={PATIENT_HOME} replace />;
  }

  // key={userId} remounts every page when the signed-in account changes.
  return <NavShell key={userId ?? "demo"} />;
}
