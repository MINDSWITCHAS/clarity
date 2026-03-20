import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Zap, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react";

type AuthMode = "login" | "signup" | "forgot" | "reset";

function getResetToken(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("reset");
}

function clearResetToken() {
  const url = new URL(window.location.href);
  url.searchParams.delete("reset");
  window.history.replaceState({}, "", url.toString());
}

export default function AuthPage() {
  const { login, signup } = useAuth();
  const { t } = useI18n();
  const ta = t.auth;

  const resetToken = getResetToken();
  const [mode, setMode] = useState<AuthMode>(resetToken ? "reset" : "login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [forgotDone, setForgotDone] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [resetErr, setResetErr] = useState("");

  useEffect(() => {
    // If a reset token appears after initial render, switch to reset mode
    if (resetToken) setMode("reset");
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else if (mode === "signup") {
        await signup(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : ta.error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setForgotDone(true);
    } catch {
      setError(ta.error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetErr("");
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken, password: newPassword }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setResetErr((body as { error?: string }).error ?? ta.error);
        return;
      }
      clearResetToken();
      setResetDone(true);
      // Give auth context time to reload
      setTimeout(() => window.location.reload(), 800);
    } catch {
      setResetErr(ta.error);
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = () => {
    setMode((m) => (m === "login" ? "signup" : "login"));
    setError("");
  };

  const goForgot = () => {
    setMode("forgot");
    setError("");
    setForgotDone(false);
  };

  const goLogin = () => {
    setMode("login");
    setError("");
    setForgotDone(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 mb-8 justify-center">
          <Zap className="w-4.5 h-4.5 text-foreground/55 shrink-0" />
          <span className="font-semibold text-lg tracking-[0.12em] uppercase text-foreground">CLARITY</span>
        </div>

        <div className="bg-card border border-border/50 rounded-2xl p-7 shadow-md">

          {/* ── RESET MODE ── */}
          {mode === "reset" && (
            <>
              <h1 className="text-lg font-bold mb-1">{ta.resetTitle}</h1>
              <p className="text-sm text-muted-foreground mb-6">{ta.resetSubtitle}</p>

              {resetDone ? (
                <div className="flex items-start gap-2 text-sm text-green-700 dark:text-green-400 bg-green-500/10 rounded-lg px-3 py-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ta.resetSuccess}</span>
                </div>
              ) : (
                <form onSubmit={handleReset} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="new-password"
                      className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
                    >
                      {ta.newPasswordLabel}
                    </Label>
                    <Input
                      id="new-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder={ta.newPasswordPlaceholder}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={8}
                      className="h-10"
                    />
                  </div>

                  {resetErr && (
                    <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{resetErr}</span>
                    </div>
                  )}

                  <Button type="submit" className="w-full h-10 font-semibold" disabled={isLoading}>
                    {isLoading ? ta.resettingPassword : ta.resetPassword}
                  </Button>
                </form>
              )}

              {resetErr && (
                <p className="text-center text-sm text-muted-foreground mt-4">
                  <button
                    type="button"
                    onClick={goLogin}
                    className="font-semibold text-foreground hover:text-primary transition-colors"
                  >
                    {ta.backToLogin}
                  </button>
                </p>
              )}
            </>
          )}

          {/* ── FORGOT MODE ── */}
          {mode === "forgot" && (
            <>
              <button
                type="button"
                onClick={goLogin}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-4"
              >
                <ArrowLeft className="w-3 h-3" />
                {ta.backToLogin}
              </button>

              <h1 className="text-lg font-bold mb-1">{ta.forgotTitle}</h1>
              <p className="text-sm text-muted-foreground mb-6">{ta.forgotSubtitle}</p>

              {forgotDone ? (
                <div className="flex items-start gap-2 text-sm text-green-700 dark:text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-3 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ta.forgotSuccess}</span>
                </div>
              ) : (
                <form onSubmit={handleForgot} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="forgot-email"
                      className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
                    >
                      {ta.emailLabel}
                    </Label>
                    <Input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="h-10"
                    />
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <Button type="submit" className="w-full h-10 font-semibold" disabled={isLoading}>
                    {isLoading ? ta.sendingResetLink : ta.sendResetLink}
                  </Button>
                </form>
              )}
            </>
          )}

          {/* ── LOGIN / SIGNUP MODE ── */}
          {(mode === "login" || mode === "signup") && (
            <>
              <h1 className="text-lg font-bold mb-1">
                {mode === "login" ? ta.loginTitle : ta.signupTitle}
              </h1>
              <p className="text-sm text-muted-foreground mb-6">
                {mode === "login" ? ta.loginSubtitle : ta.signupSubtitle}
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="email"
                    className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
                  >
                    {ta.emailLabel}
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-10"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="password"
                      className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider"
                    >
                      {ta.passwordLabel}
                    </Label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={goForgot}
                        className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {ta.forgotPassword}
                      </button>
                    )}
                  </div>
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    placeholder={mode === "signup" ? ta.passwordPlaceholder : ""}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={mode === "signup" ? 8 : undefined}
                    className="h-10"
                  />
                </div>

                {error && (
                  <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full h-10 font-semibold"
                  disabled={isLoading}
                >
                  {isLoading
                    ? mode === "login" ? ta.signingIn : ta.creatingAccount
                    : mode === "login" ? ta.signIn : ta.createAccount}
                </Button>
              </form>
            </>
          )}
        </div>

        {(mode === "login" || mode === "signup") && (
          <p className="text-center text-sm text-muted-foreground mt-5">
            {mode === "login" ? ta.noAccount : ta.haveAccount}{" "}
            <button
              type="button"
              onClick={switchMode}
              className="font-semibold text-foreground hover:text-primary transition-colors"
            >
              {mode === "login" ? ta.signUp : ta.signIn}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
