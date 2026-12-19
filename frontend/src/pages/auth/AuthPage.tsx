import { Link, useLocation } from "react-router-dom";
import { SignIn, SignUp } from "@clerk/clerk-react";
import { AuthFrame } from "@/components/auth/AuthFrame";

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

/** Clerk's widget re-skinned into the Nocturne palette (violet / coral / amber on deep violet-black). */
const appearance = {
  variables: {
    colorPrimary: "#8b5cf6",
    colorBackground: "#130b2e",
    colorInputBackground: "rgba(255,255,255,0.05)",
    colorInputText: "#f5f0ff",
    colorText: "#f5f0ff",
    colorTextSecondary: "#a89fc8",
    colorTextOnPrimaryBackground: "#1a0b2e",
    colorNeutral: "#f5f0ff",
    colorDanger: "#ff6b81",
    colorSuccess: "#8b5cf6",
    colorWarning: "#ffc66b",
    borderRadius: "0.9rem",
    fontFamily: "Inter, system-ui, sans-serif",
  },
  elements: {
    rootBox: { width: "100%" },
    cardBox: { width: "100%", boxShadow: "none", border: "1px solid #2b2152", borderRadius: "1.25rem", background: "rgba(19,11,46,0.7)", overflow: "hidden" },
    card: { background: "transparent", boxShadow: "none" },
    headerTitle: { display: "none" },
    headerSubtitle: { display: "none" },
    header: { display: "none" },
    socialButtonsBlockButton: { border: "1px solid #2b2152", background: "rgba(255,255,255,0.04)" },
    formButtonPrimary: {
      backgroundImage: "linear-gradient(110deg,#8b5cf6,#ff6b81 58%,#ffc66b)",
      color: "#1a0b2e",
      fontWeight: 600,
      boxShadow: "0 10px 30px -12px rgba(255,107,129,.7)",
    },
    footer: { background: "transparent" },
    footerActionLink: { color: "#ffc66b" },
    formFieldInput: { border: "1px solid #2b2152" },
    dividerLine: { background: "#2b2152" },
  },
} as const;

/**
 * The one and only sign-in / sign-up screen. No role is chosen here: after
 * signing in, ProtectedLayout asks "doctor or patient?" exactly once for an
 * account that has no profile yet, and routes everyone else to their portal.
 */
export function AuthPage() {
  const isSignUp = useLocation().pathname.startsWith("/sign-up");

  return (
    <AuthFrame
      title={isSignUp ? "Create your account" : "Welcome back"}
      subtitle={
        isSignUp
          ? "Sign up once. You'll choose whether you're a doctor or a patient right after."
          : "Sign in to continue to your MedSys portal."
      }
    >
      {CLERK_PUBLISHABLE_KEY ? (
        isSignUp ? (
          <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/dashboard" appearance={appearance} />
        ) : (
          <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" appearance={appearance} />
        )
      ) : (
        <div className="vs-card p-6 text-center font-mono text-xs text-clay-alert">
          Sign-in isn't configured. Set VITE_CLERK_PUBLISHABLE_KEY in frontend/.env.
        </div>
      )}
      <p style={{ marginTop: 18, fontSize: 12, color: "var(--lp-dim)", textAlign: "center" }}>
        <Link to="/" className="lp-link">Back to home</Link>
      </p>
    </AuthFrame>
  );
}
