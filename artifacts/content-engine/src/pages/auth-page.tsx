import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Zap, AlertCircle, CheckCircle2, ArrowLeft, Mail, Check, Tag, Eye, EyeOff } from "lucide-react";

import { PromoCodeInput } from "@/components/promo-code-input";

const REMEMBER_EMAIL_KEY = "ce-remembered-email";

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
  const { t, locale, setLocale } = useI18n();
  const ta = t.auth;

  const resetToken = getUrlParam("reset");
  const verifyToken = getUrlParam("verify");

  const [mode, setMode] = useState<AuthMode>(() => {
    if (verifyToken) return "verifying";
    if (resetToken) return "reset";
    return "login";
  });

  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBER_EMAIL_KEY) ?? "");
  const [rememberMe, setRememberMe] = useState(() => !!localStorage.getItem(REMEMBER_EMAIL_KEY));
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [forgotDone, setForgotDone] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [resetErr, setResetErr] = useState("");
  const [resendSent, setResendSent] = useState(false);
  const [promoApplied, setPromoApplied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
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
        if (rememberMe) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim().toLowerCase());
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } else if (mode === "signup") {
        const result = await signup(email, password, locale);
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
        body: JSON.stringify({ email: email.trim().toLowerCase(), locale }),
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
        body: JSON.stringify({ email: email.trim().toLowerCase(), locale }),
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
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-10 relative">
      <div className="absolute top-4 right-20">
        <button
          type="button"
          onClick={() => setLocale(locale === "da" ? "en" : "da")}
          className="rounded-lg border border-border/50 px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          {locale === "da" ? "EN" : "DA"}
        </button>
      </div>
      <div className={`w-full ${showValueProp ? "max-w-3xl flex flex-col sm:flex-row rounded-2xl overflow-hidden shadow-lg border border-border/40 bg-card" : "max-w-sm"}`}>

      {/* ── LEFT: Brand hero — split layout (sm+) ── */}
      {showValueProp && (
        <div className="hidden sm:flex flex-col justify-center px-10 py-12 w-[45%] bg-background border-r border-border/30">
          <div className="flex items-center gap-2 mb-8">
            <Zap className="w-5 h-5 text-foreground/50 shrink-0" />
            <span className="font-semibold text-base tracking-[0.14em] uppercase text-foreground">CLARITY</span>
          </div>
          <h1 className="text-[26px] font-bold text-foreground leading-snug tracking-tight mb-4">
            {vp.headline}
          </h1>
          <p className="text-[15px] text-muted-foreground leading-relaxed">
            {vp.sub}
          </p>
        </div>
      )}

      {/* ── RIGHT: Auth forms ── */}
      <div className={`flex flex-col justify-center items-center px-8 py-10 ${showValueProp ? "flex-1" : "w-full"}`}>

        {/* Mobile: logo + compact headline above card */}
        {showValueProp && (
          <div className="sm:hidden w-full max-w-[320px] mb-5">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-foreground/50 shrink-0" />
              <span className="font-semibold text-sm tracking-[0.14em] uppercase text-foreground">CLARITY</span>
            </div>
            <h1 className="text-[15px] font-bold text-foreground leading-tight mb-1">{vp.headline}</h1>
            <p className="text-[12px] text-muted-foreground leading-snug">{vp.sub}</p>
          </div>
        )}

        {/* Non-showValueProp: logo */}
        {!showValueProp && (
          <div className="flex items-center gap-2 mb-8">
            <Zap className="w-4.5 h-4.5 text-foreground/55 shrink-0" />
            <span className="font-semibold text-lg tracking-[0.12em] uppercase text-foreground">CLARITY</span>
          </div>
        )}

        <div className="w-full max-w-[320px]">
          <div className={showValueProp ? "p-2" : "bg-card border border-border/50 rounded-2xl p-5 shadow-md"}>

          {/* ── VERIFYING (auto) ── */}
          {mode === "verifying" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <span className="w-5 h-5 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">{ta.verifying}</p>
            </div>
          )}

          {/* ── VERIFIED ── */}
          {mode === "verified" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 text-sm bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3.5">
                <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-green-700 mb-0.5">{ta.verifiedTitle}</p>
                  <p className="text-green-700/80">{ta.verifiedBody}</p>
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
                  <p className="text-[12px] font-semibold text-green-800">{ta.promoActivated}</p>
                </div>
              )}

              <Button className="w-full h-10 font-semibold" onClick={() => window.location.reload()}>
                {ta.goToApp}
              </Button>
            </div>
          )}

          {/* ── VERIFY SENT (after signup) ── */}
          {mode === "verify-sent" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 px-4 py-4 bg-brand/[0.06] border border-brand/20 rounded-2xl">
                <Mail className="w-4.5 h-4.5 text-brand shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-foreground mb-1">{ta.checkInbox}</p>
                  <p className="text-[13px] text-muted-foreground leading-relaxed">
                    {ta.verifySentBody.split("{email}")[0]}<strong>{email}</strong>{ta.verifySentBody.split("{email}")[1]}
                  </p>
                </div>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                {ta.notReceived}{" "}
                <button
                  type="button"
                  disabled={resendSent}
                  onClick={handleResendVerification}
                  className="font-semibold text-foreground hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {resendSent ? ta.resendSent : ta.resendAgain}
                </button>
              </p>
              <button
                type="button"
                onClick={goLogin}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto"
              >
                <ArrowLeft className="w-3 h-3" />
                {ta.backToLoginShort}
              </button>
            </div>
          )}

          {/* ── RESET MODE ── */}
          {mode === "reset" && (
            <>
              <h1 className="text-xl font-bold mb-1">{ta.resetTitle}</h1>
              <p className="text-[15px] text-muted-foreground mb-6">{ta.resetSubtitle}</p>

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
                    <div className="relative">
                      <Input
                        id="new-password"
                        type={showNewPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder={ta.newPasswordPlaceholder}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={8}
                        className="h-10 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        tabIndex={-1}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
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

              <h1 className="text-xl font-bold mb-1">{ta.forgotTitle}</h1>
              <p className="text-[15px] text-muted-foreground mb-6">{ta.forgotSubtitle}</p>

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
              <h1 className="text-xl font-bold mb-1">
                {mode === "login" ? ta.loginTitle : ta.signupTitle}
              </h1>
              <p className="text-[15px] text-muted-foreground mb-5">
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
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      placeholder={mode === "signup" ? ta.passwordPlaceholder : ""}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={mode === "signup" ? 8 : undefined}
                      className="h-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {mode === "login" && (
                  <label className="flex items-center gap-2.5 cursor-pointer select-none w-fit">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={rememberMe}
                      onClick={() => setRememberMe((v) => !v)}
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        rememberMe
                          ? "bg-brand border-brand"
                          : "bg-background border-border hover:border-brand/60"
                      }`}
                    >
                      {rememberMe && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                    </button>
                    <span className="text-[12px] text-muted-foreground">{ta.rememberMe}</span>
                  </label>
                )}

                {error && (
                  <div className="space-y-2">
                    <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                    {isNotVerified && email && (
                      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border border-border/50 rounded-lg">
                        <p className="text-[11px] text-muted-foreground">{ta.notReceived}</p>
                        <button
                          type="button"
                          disabled={resendSent}
                          onClick={handleResendVerification}
                          className="text-[11px] font-semibold text-brand hover:text-brand/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {resendSent ? ta.resendSent : ta.resendVerification}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 h-10 font-medium"
                    onClick={switchMode}
                    disabled={isLoading}
                  >
                    {mode === "login" ? vp.cta : ta.signIn}
                  </Button>
                  <Button type="submit" className="flex-1 h-10 font-semibold" disabled={isLoading}>
                    {isLoading
                      ? mode === "login" ? ta.signingIn : ta.creatingAccount
                      : mode === "login" ? ta.signIn : ta.createAccount}
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
        </div>
      </div>
      </div>
    </div>
  );
}
