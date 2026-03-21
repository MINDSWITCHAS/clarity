import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Zap, AlertCircle, CheckCircle2, ArrowLeft, Mail, Check, Tag } from "lucide-react";
import { PromoCodeInput } from "@/components/promo-code-input";

type AuthMode = "login" | "signup" | "forgot" | "reset" | "verify-sent" | "verifying" | "verified";

function getUrlParam(key: string): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get(key);
}

function clearUrlParam(key: string) {
  const url = new URL(window.location.href);
  url.searchParams.delete(key);
  window.history.replaceState({}, "", url.toString());
}

export default function AuthPage() {
  const { login, signup, refreshUsage } = useAuth();
  const { t } = useI18n();
  const ta = t.auth;

  const resetToken = getUrlParam("reset");
  const verifyToken = getUrlParam("verify");

  const [mode, setMode] = useState<AuthMode>(() => {
    if (verifyToken) return "verifying";
    if (resetToken) return "reset";
    return "login";
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [forgotDone, setForgotDone] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [resetErr, setResetErr] = useState("");
  const [resendSent, setResendSent] = useState(false);
  const [promoApplied, setPromoApplied] = useState(false);
  const [isNotVerified, setIsNotVerified] = useState(false);
  const [verifyError, setVerifyError] = useState("");

  // Auto-verify when token is in URL
  useEffect(() => {
    if (verifyToken && mode === "verifying") {
      (async () => {
        setIsLoading(true);
        try {
          const r = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(verifyToken)}`, {
            credentials: "include",
          });
          clearUrlParam("verify");
          if (r.ok) {
            sessionStorage.setItem("ce-just-verified", "1");
            await refreshUsage();
            setMode("verified");
          } else {
            const body = await r.json().catch(() => ({}));
            setVerifyError((body as { error?: string }).error ?? "Verification failed. Try requesting a new link.");
            setMode("login");
          }
        } catch {
          setVerifyError("Could not complete verification. Please try again.");
          setMode("login");
        } finally {
          setIsLoading(false);
        }
      })();
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsNotVerified(false);
    setIsLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else if (mode === "signup") {
        const result = await signup(email, password);
        if (result.requiresVerification) {
          setMode("verify-sent");
        }
      }
    } catch (err) {
      const e = err as Error & { code?: string };
      if (e.code === "EMAIL_NOT_VERIFIED") {
        setIsNotVerified(true);
      }
      setError(e.message ?? ta.error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { error?: string };
        setError(body.error ?? ta.error);
      } else {
        setForgotDone(true);
      }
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
      clearUrlParam("reset");
      setResetDone(true);
      await refreshUsage();
      setTimeout(() => window.location.reload(), 800);
    } catch {
      setResetErr(ta.error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email || resendSent) return;
    setResendSent(true);
    try {
      await fetch("/api/auth/resend-verification", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
    } catch {
      // fail silently — user already sees "sent" state
    }
  };

  const switchMode = () => {
    setMode((m) => (m === "login" ? "signup" : "login"));
    setError("");
    setIsNotVerified(false);
  };

  const goForgot = () => { setMode("forgot"); setError(""); setForgotDone(false); };
  const goLogin = () => { setMode("login"); setError(""); setForgotDone(false); setIsNotVerified(false); };

  const showValueProp = mode === "login" || mode === "signup";
  const vp = ta.valueProp;

  return (
    <div className={`min-h-screen bg-background ${showValueProp ? "flex flex-col md:flex-row" : "flex items-center justify-center p-6"}`}>

      {/* ── LEFT: Brand hero — desktop only ── */}
      {showValueProp && (
        <div className="hidden md:flex flex-col justify-center px-12 py-12 w-1/2 min-h-screen border-r border-border/20">
          <div className="flex items-center gap-2 mb-12">
            <Zap className="w-4 h-4 text-foreground/50 shrink-0" />
            <span className="font-semibold text-sm tracking-[0.14em] uppercase text-foreground">CLARITY</span>
          </div>
          <h1 className="text-[26px] font-bold text-foreground leading-tight tracking-tight mb-3 max-w-[320px]">
            {vp.headline}
          </h1>
          <p className="text-[13px] text-muted-foreground leading-relaxed mb-8 max-w-[290px]">
            {vp.sub}
          </p>
          {mode === "login" && (
            <Button
              className="h-10 px-6 font-semibold w-fit"
              onClick={() => { setMode("signup"); setError(""); setIsNotVerified(false); }}
            >
              {vp.cta}
            </Button>
          )}
        </div>
      )}

      {/* ── RIGHT: Auth forms ── */}
      <div className={`flex flex-col justify-center items-center px-6 py-8 ${showValueProp ? "flex-1 md:min-h-screen" : "w-full"}`}>

        {/* Mobile logo (hidden on desktop when split layout is active) */}
        {showValueProp ? (
          <div className="md:hidden flex items-center gap-2 mb-5">
            <Zap className="w-4 h-4 text-foreground/50 shrink-0" />
            <span className="font-semibold text-sm tracking-[0.14em] uppercase text-foreground">CLARITY</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 mb-8">
            <Zap className="w-4.5 h-4.5 text-foreground/55 shrink-0" />
            <span className="font-semibold text-lg tracking-[0.12em] uppercase text-foreground">CLARITY</span>
          </div>
        )}

        {/* Mobile-only compact headline */}
        {showValueProp && (
          <div className="md:hidden w-full max-w-[340px] mb-4">
            <h1 className="text-[16px] font-bold text-foreground leading-tight mb-1">{vp.headline}</h1>
            <p className="text-[12px] text-muted-foreground leading-snug">{vp.sub}</p>
          </div>
        )}

        <div className="w-full max-w-[340px]">
          <div className="bg-card border border-border/50 rounded-2xl p-5 shadow-md">

          {/* ── VERIFYING (auto) ── */}
          {mode === "verifying" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <span className="w-5 h-5 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">Bekræfter din email…</p>
            </div>
          )}

          {/* ── VERIFIED ── */}
          {mode === "verified" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 text-sm bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3.5">
                <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-green-700 mb-0.5">Email bekræftet</p>
                  <p className="text-green-700/80">Din konto er aktiv. Du er nu logget ind.</p>
                </div>
              </div>

              {/* Promo code input — user is now authenticated */}
              {!promoApplied && (
                <div className="border border-border/50 rounded-xl px-4 py-3.5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <p className="text-[12px] font-semibold text-foreground/70">{t.promo.haveCode}</p>
                  </div>
                  <PromoCodeInput onSuccess={() => setPromoApplied(true)} />
                </div>
              )}
              {promoApplied && (
                <div className="flex items-center gap-2 px-4 py-3 bg-green-50 border border-green-200/60 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  <p className="text-[12px] font-semibold text-green-800">Kode aktiveret!</p>
                </div>
              )}

              <Button className="w-full h-10 font-semibold" onClick={() => window.location.reload()}>
                Gå til app
              </Button>
            </div>
          )}

          {/* ── VERIFY SENT (after signup) ── */}
          {mode === "verify-sent" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 px-4 py-4 bg-brand/[0.06] border border-brand/20 rounded-2xl">
                <Mail className="w-4.5 h-4.5 text-brand shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-foreground mb-1">Tjek din inbox</p>
                  <p className="text-[13px] text-muted-foreground leading-relaxed">
                    Vi har sendt et bekræftelseslink til <strong>{email}</strong>. Klik på linket for at aktivere din konto.
                  </p>
                </div>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                Ikke modtaget?{" "}
                <button
                  type="button"
                  disabled={resendSent}
                  onClick={handleResendVerification}
                  className="font-semibold text-foreground hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {resendSent ? "Sendt ✓" : "Send igen"}
                </button>
              </p>
              <button
                type="button"
                onClick={goLogin}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto"
              >
                <ArrowLeft className="w-3 h-3" />
                Tilbage til login
              </button>
            </div>
          )}

          {/* ── RESET MODE ── */}
          {mode === "reset" && (
            <>
              <h1 className="text-lg font-bold mb-1">{ta.resetTitle}</h1>
              <p className="text-sm text-muted-foreground mb-6">{ta.resetSubtitle}</p>

              {resetDone ? (
                <div className="flex items-start gap-2 text-sm text-green-700 bg-green-500/10 rounded-lg px-3 py-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ta.resetSuccess}</span>
                </div>
              ) : (
                <form onSubmit={handleReset} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-password" className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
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
                  <button type="button" onClick={goLogin} className="font-semibold text-foreground hover:text-primary transition-colors">
                    {ta.backToLogin}
                  </button>
                </p>
              )}
            </>
          )}

          {/* ── FORGOT MODE ── */}
          {mode === "forgot" && (
            <>
              <button type="button" onClick={goLogin} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-4">
                <ArrowLeft className="w-3 h-3" />
                {ta.backToLogin}
              </button>

              <h1 className="text-lg font-bold mb-1">{ta.forgotTitle}</h1>
              <p className="text-sm text-muted-foreground mb-6">{ta.forgotSubtitle}</p>

              {forgotDone ? (
                <div className="flex items-start gap-2 text-sm text-green-700 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-3 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ta.forgotSuccess}</span>
                </div>
              ) : (
                <form onSubmit={handleForgot} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-email" className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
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
              <h1 className="text-base font-bold mb-0.5">
                {mode === "login" ? ta.loginTitle : ta.signupTitle}
              </h1>
              <p className="text-[13px] text-muted-foreground mb-4">
                {mode === "login" ? ta.loginSubtitle : ta.signupSubtitle}
              </p>

              {verifyError && (
                <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5 mb-4">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{verifyError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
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
                    <Label htmlFor="password" className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                      {ta.passwordLabel}
                    </Label>
                    {mode === "login" && (
                      <button type="button" onClick={goForgot} className="text-[10px] text-muted-foreground hover:text-foreground transition-colors px-1.5 py-0.5 rounded hover:ring-1 hover:ring-brand hover:ring-offset-1">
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
                  <div className="space-y-2">
                    <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                    {isNotVerified && email && (
                      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border border-border/50 rounded-lg">
                        <p className="text-[11px] text-muted-foreground">Ikke modtaget?</p>
                        <button
                          type="button"
                          disabled={resendSent}
                          onClick={handleResendVerification}
                          className="text-[11px] font-semibold text-brand hover:text-brand/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {resendSent ? "Sendt ✓" : "Send bekræftelsesmail igen"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <Button type="submit" className="w-full h-10 font-semibold" disabled={isLoading}>
                  {isLoading
                    ? mode === "login" ? ta.signingIn : ta.creatingAccount
                    : mode === "login" ? ta.signIn : ta.createAccount}
                </Button>
              </form>
            </>
          )}
        </div>

          {(mode === "login" || mode === "signup") && (
            <p className="text-center text-sm text-muted-foreground mt-4">
              {mode === "login" ? ta.noAccount : ta.haveAccount}{" "}
              <button
                type="button"
                onClick={switchMode}
                className="font-semibold text-foreground hover:text-primary transition-colors"
              >
                {mode === "login" ? vp.cta : ta.signIn}
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
