import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Settings, User, CreditCard, Globe, Database,
  Pencil, Check, Eye, EyeOff, AlertCircle, CheckCircle2,
  KeyRound, Crown, Zap, ArrowRight, AlertTriangle, Download,
  Trash2, UserX, Scale, ChevronDown, ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { PromoCodeInput } from "@/components/promo-code-input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Locale } from "@/i18n/translations";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

type DeleteState = "idle" | "deleting" | "done";

function SectionHeading({ icon: Icon, label }: { icon: React.ElementType; label: string }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="w-6 h-6 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
      </div>
      <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-[0.08em]">{label}</span>
    </div>
  );
}

function RowLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-[11px] font-medium text-muted-foreground/70 shrink-0">{children}</span>;
}

export function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const { user, logout, refreshUsage } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const da = locale === "da";
  const tp = t.privacy;
  const tb = t.billing;

  // ── Konto: email edit ─────────────────────────────────────────────
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  // ── Konto: password change ─────────────────────────────────────────
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwOpen, setPwOpen] = useState(false);

  // ── Betaling ───────────────────────────────────────────────────────
  const [isCheckingOut, setIsCheckingOut] = useState<"monthly" | "annual" | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  // ── Data: delete states ────────────────────────────────────────────
  const [confirmDeleteData, setConfirmDeleteData] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deleteDataState, setDeleteDataState] = useState<DeleteState>("idle");
  const [deleteAccountState, setDeleteAccountState] = useState<DeleteState>("idle");
  const [gdprOpen, setGdprOpen] = useState(false);

  if (!user) return null;

  const tier = user.tier;
  const isPro = tier === "pro";
  const isPromo = tier === "promo";
  const isLimited = tier === "limited";
  const isLocked = tier === "locked";

  const memberSince = new Date(user.createdAt ?? Date.now()).toLocaleDateString(
    da ? "da-DK" : "en-GB",
    { year: "numeric", month: "long" }
  );

  const tierLabel = () => {
    switch (tier) {
      case "pro":     return da ? "Pro — aktiv" : "Pro — active";
      case "promo":   return da ? "Promo — ulåst" : "Promo — unlocked";
      case "trial":   return da ? "Prøveperiode" : "Trial";
      case "limited": return da ? "Begrænset" : "Limited";
      default:        return da ? "Låst" : "Locked";
    }
  };

  const planColor = isPro || isPromo
    ? "text-success bg-success-muted border-success-border"
    : isLocked
    ? "text-destructive bg-destructive/8 border-destructive/20"
    : isLimited
    ? "text-upgrade bg-upgrade-muted border-upgrade-border"
    : "text-brand bg-brand-muted border-brand-border";

  const planLabel = isPro
    ? `${tb.pro} · ${user.subscriptionPlan === "annual" ? tb.annual : tb.monthly}`
    : isPromo ? tb.promo
    : isLimited ? tb.trialLimited
    : isLocked ? tb.locked
    : tb.trialActive;

  // ── Handlers ───────────────────────────────────────────────────────
  const handleStartEditEmail = () => {
    setEmailInput(user.email);
    setEmailError(null);
    setEmailSuccess(false);
    setEditingEmail(true);
    setTimeout(() => emailRef.current?.focus(), 60);
  };

  const handleSaveEmail = async () => {
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError(tp.editEmailInvalid);
      return;
    }
    setEmailSaving(true);
    setEmailError(null);
    try {
      const res = await fetch("/api/account/email", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (!res.ok) {
        setEmailError(res.status === 409 ? tp.editEmailInUse : (data.error ?? tp.editEmailInvalid));
        return;
      }
      await refreshUsage();
      setEditingEmail(false);
      setEmailSuccess(true);
      setTimeout(() => setEmailSuccess(false), 3000);
    } catch {
      setEmailError(tp.editEmailInvalid);
    } finally {
      setEmailSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(false);
    if (!currentPw || !newPw) {
      setPwError(da ? "Udfyld begge felter." : "Please fill in both fields.");
      return;
    }
    if (newPw.length < 8) {
      setPwError(da ? "Ny adgangskode skal være mindst 8 tegn." : "New password must be at least 8 characters.");
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPwError(data.error ?? (da ? "Noget gik galt." : "Something went wrong."));
        return;
      }
      setPwSuccess(true);
      setCurrentPw("");
      setNewPw("");
      setPwOpen(false);
      setTimeout(() => setPwSuccess(false), 4000);
    } catch {
      setPwError(da ? "Forbindelsesfejl. Prøv igen." : "Connection error. Try again.");
    } finally {
      setPwSaving(false);
    }
  };

  const handleOpenPortal = async () => {
    setIsOpeningPortal(true);
    setPortalError(null);
    try {
      const r = await fetch("/api/billing/portal", { method: "POST", credentials: "include" });
      const data = await r.json();
      if (!r.ok) { setPortalError(data.error ?? tb.errorGeneral); return; }
      if (data.url) window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      setPortalError(tb.errorPortal);
    } finally {
      setIsOpeningPortal(false);
    }
  };

  const handleCheckout = async (plan: "monthly" | "annual") => {
    setIsCheckingOut(plan);
    setCheckoutError(null);
    try {
      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) { setCheckoutError(data.error ?? tb.errorGeneral); return; }
      if (data.url) window.location.href = data.url;
    } catch {
      setCheckoutError(tb.errorCheckout);
    } finally {
      setIsCheckingOut(null);
    }
  };

  const handleDeleteData = async () => {
    setDeleteDataState("deleting");
    try {
      await fetch("/api/account/data", { method: "DELETE", credentials: "include" });
      setDeleteDataState("done");
      setTimeout(() => setDeleteDataState("idle"), 3500);
    } catch {
      setDeleteDataState("idle");
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteAccountState("deleting");
    try {
      await fetch("/api/account", { method: "DELETE", credentials: "include" });
      setDeleteAccountState("done");
      setTimeout(() => logout(), 2000);
    } catch {
      setDeleteAccountState("idle");
    }
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
              onClick={onClose}
            />
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="fixed left-0 md:left-56 top-0 bottom-0 z-50 w-full max-w-[440px] bg-card border-r border-border shadow-2xl flex flex-col"
            >
              {/* ── Header ─────────────────────────────── */}
              <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-muted-foreground" />
                  <h2 className="text-sm font-bold">{da ? "Indstillinger" : "Settings"}</h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* ── Content ────────────────────────────── */}
              <div className="flex-1 overflow-y-auto">
                <div className="p-5 space-y-7">

                  {/* ══ KONTO ════════════════════════════ */}
                  <section>
                    <SectionHeading icon={User} label={da ? "Konto" : "Account"} />
                    <div className="space-y-4">

                      {/* Email */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <RowLabel>E-mail</RowLabel>
                          {!editingEmail && (
                            <button
                              type="button"
                              onClick={handleStartEditEmail}
                              className="flex items-center gap-1 text-[11px] font-medium text-brand/70 hover:text-brand transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              {da ? "Skift" : "Change"}
                            </button>
                          )}
                        </div>

                        {editingEmail ? (
                          <div className="space-y-2">
                            <input
                              ref={emailRef}
                              type="email"
                              value={emailInput}
                              onChange={(e) => { setEmailInput(e.target.value); setEmailError(null); }}
                              onKeyDown={(e) => { if (e.key === "Enter") handleSaveEmail(); if (e.key === "Escape") setEditingEmail(false); }}
                              placeholder={tp.editEmailPlaceholder}
                              className={cn(
                                "w-full text-sm px-3 py-2 rounded-xl border bg-background",
                                "placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 transition-all",
                                emailError
                                  ? "border-destructive/50 focus:ring-destructive/20"
                                  : "border-border/60 focus:ring-brand/25 focus:border-brand/50"
                              )}
                            />
                            {emailError && <p className="text-[11px] text-destructive">{emailError}</p>}
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={handleSaveEmail}
                                disabled={emailSaving}
                                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-brand text-brand-foreground hover:bg-brand/90 transition-colors disabled:opacity-60"
                              >
                                <Check className="w-3 h-3" />
                                {emailSaving ? tp.editEmailSaving : tp.editEmailSave}
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditingEmail(false); setEmailError(null); }}
                                disabled={emailSaving}
                                className="text-xs font-medium px-3 py-1.5 rounded-lg border border-border/60 text-muted-foreground hover:bg-muted/50 transition-colors"
                              >
                                {tp.editEmailCancel}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-medium text-foreground/80 truncate">{user.email}</span>
                            {emailSuccess && (
                              <motion.span
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0 }}
                                className="text-[11px] font-semibold text-success flex items-center gap-1 shrink-0"
                              >
                                <Check className="w-3 h-3" />
                                {tp.editEmailSuccess}
                              </motion.span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Member since + plan */}
                      <div className="flex items-center justify-between py-2 border-t border-border/30">
                        <RowLabel>{da ? "Medlem siden" : "Member since"}</RowLabel>
                        <span className="text-[13px] font-medium text-foreground/80">{memberSince}</span>
                      </div>

                      <div className="flex items-center justify-between py-2 border-t border-border/30">
                        <RowLabel>{da ? "Plan" : "Plan"}</RowLabel>
                        <span className={cn(
                          "text-[11px] font-semibold px-2 py-0.5 rounded-full border",
                          planColor
                        )}>
                          {tierLabel()}
                        </span>
                      </div>

                      {/* Change password */}
                      <div className="border-t border-border/30 pt-2">
                        <button
                          type="button"
                          onClick={() => { setPwOpen((v) => !v); setPwError(null); }}
                          className="flex items-center justify-between w-full py-1.5 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <KeyRound className="w-3.5 h-3.5 text-muted-foreground" />
                            <span className="text-[13px] font-medium text-foreground/80">
                              {da ? "Skift adgangskode" : "Change password"}
                            </span>
                          </div>
                          {pwOpen
                            ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                            : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
                        </button>

                        {pwSuccess && !pwOpen && (
                          <div className="flex items-center gap-2 text-xs text-success mt-2">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            {da ? "Adgangskode opdateret." : "Password updated."}
                          </div>
                        )}

                        <AnimatePresence>
                          {pwOpen && (
                            <motion.form
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.18 }}
                              onSubmit={handleChangePassword}
                              className="mt-3 space-y-3 overflow-hidden"
                            >
                              <div className="space-y-1.5">
                                <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                  {da ? "Nuværende adgangskode" : "Current password"}
                                </Label>
                                <div className="relative">
                                  <Input
                                    type={showCurrentPw ? "text" : "password"}
                                    value={currentPw}
                                    onChange={(e) => setCurrentPw(e.target.value)}
                                    autoComplete="current-password"
                                    className="h-9 pr-9 text-sm"
                                    placeholder={da ? "Din nuværende kode" : "Your current password"}
                                  />
                                  <button type="button" onClick={() => setShowCurrentPw((v) => !v)} tabIndex={-1}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                                    {showCurrentPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                  {da ? "Ny adgangskode" : "New password"}
                                </Label>
                                <div className="relative">
                                  <Input
                                    type={showNewPw ? "text" : "password"}
                                    value={newPw}
                                    onChange={(e) => setNewPw(e.target.value)}
                                    autoComplete="new-password"
                                    className="h-9 pr-9 text-sm"
                                    placeholder={da ? "Mindst 8 tegn" : "At least 8 characters"}
                                    minLength={8}
                                  />
                                  <button type="button" onClick={() => setShowNewPw((v) => !v)} tabIndex={-1}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                                    {showNewPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              </div>

                              {pwError && (
                                <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                  <span>{pwError}</span>
                                </div>
                              )}

                              <Button type="submit" size="sm" disabled={pwSaving} className="w-full h-9 font-semibold">
                                {pwSaving ? (da ? "Gemmer…" : "Saving…") : (da ? "Gem ny adgangskode" : "Save new password")}
                              </Button>
                            </motion.form>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </section>

                  <div className="h-px bg-border/50" />

                  {/* ══ BETALING ═════════════════════════ */}
                  <section>
                    <SectionHeading icon={CreditCard} label={da ? "Betaling" : "Billing"} />

                    {/* Plan badge */}
                    <div className={cn("flex items-center gap-3 px-4 py-3 rounded-xl border mb-4", planColor)}>
                      {isPro || isPromo ? <Crown className="w-4 h-4 shrink-0" /> : isLocked ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <Zap className="w-4 h-4 shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{planLabel}</p>
                        {isPro && user.subscriptionStatus && (
                          <p className="text-[11px] opacity-70">
                            {tb.statusLabel[user.subscriptionStatus as keyof typeof tb.statusLabel] ?? user.subscriptionStatus}
                          </p>
                        )}
                        {isPromo && user.promoCode && (
                          <p className="text-[11px] opacity-70">{tb.codeLabel}: {user.promoCode}</p>
                        )}
                        {!isPro && !isPromo && (
                          <p className="text-[11px] opacity-70">{user.generationsUsed} {tb.generationsUsed}</p>
                        )}
                      </div>
                    </div>

                    {/* Pro: manage button */}
                    {isPro && (
                      <div className="space-y-2">
                        <Button variant="outline" className="w-full gap-2" disabled={isOpeningPortal} onClick={handleOpenPortal}>
                          {isOpeningPortal && <span className="w-3.5 h-3.5 border-2 border-muted-foreground/20 border-t-muted-foreground/60 rounded-full animate-spin shrink-0" />}
                          {isOpeningPortal ? tb.openingPortal : tb.manage}
                        </Button>
                        {portalError && (
                          <div className="flex items-start gap-2 px-3 py-2.5 bg-destructive/8 border border-destructive/20 rounded-xl">
                            <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0 mt-0.5" />
                            <p className="text-[11px] text-destructive leading-snug">{portalError}</p>
                          </div>
                        )}
                        <p className="text-center text-[10px] text-muted-foreground/60">{tb.stripePortalNote}</p>
                      </div>
                    )}

                    {/* Trial / limited / locked: upgrade options */}
                    {!isPro && !isPromo && (
                      <div className="space-y-3">
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{tb.upgradeToPro}</p>

                        <button
                          type="button"
                          onClick={() => handleCheckout("annual")}
                          disabled={isCheckingOut !== null}
                          className="w-full flex items-center justify-between px-4 py-3 bg-brand text-brand-foreground rounded-lg hover:bg-brand/90 disabled:opacity-60 transition-colors [box-shadow:0_2px_10px_rgba(76,111,255,0.25)]"
                        >
                          <div className="text-left">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold">{tb.annual}</p>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 bg-white/20 text-white rounded-full uppercase tracking-wide">{tb.saveAnnual}</span>
                            </div>
                            <p className="text-xs opacity-80">{tb.priceAnnual}</p>
                          </div>
                          {isCheckingOut === "annual"
                            ? <span className="w-4 h-4 border-2 border-brand-foreground/30 border-t-brand-foreground rounded-full animate-spin shrink-0" />
                            : <ArrowRight className="w-4 h-4 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCheckout("monthly")}
                          disabled={isCheckingOut !== null}
                          className="w-full flex items-center justify-between px-4 py-3 bg-muted/60 hover:bg-muted disabled:opacity-60 rounded-lg border border-border/60 hover:border-border transition-all"
                        >
                          <div className="text-left">
                            <p className="text-sm font-semibold">{tb.monthly}</p>
                            <p className="text-xs text-muted-foreground">{tb.priceMonthly}</p>
                          </div>
                          {isCheckingOut === "monthly"
                            ? <span className="w-4 h-4 border-2 border-muted-foreground/20 border-t-muted-foreground/60 rounded-full animate-spin shrink-0" />
                            : <ArrowRight className="w-4 h-4 shrink-0 text-muted-foreground" />}
                        </button>

                        {checkoutError && (
                          <div className="flex items-start gap-2 px-3 py-2 bg-destructive/8 border border-destructive/20 rounded-xl">
                            <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0 mt-0.5" />
                            <p className="text-[11px] text-destructive leading-snug">{checkoutError}</p>
                          </div>
                        )}

                        <p className="text-center text-[10px] text-muted-foreground/60">{tb.checkout.note}</p>

                        <PromoCodeInput
                          existingCode={user.promoCode}
                          existingDiscount={user.promoDiscount}
                          existingUnlocked={user.promoUnlocked}
                          existingBonusGenerations={user.bonusGenerations ?? 0}
                          onSuccess={async (discount, unlocked) => {
                            await refreshUsage();
                            if (unlocked) onClose();
                          }}
                        />
                      </div>
                    )}
                  </section>

                  <div className="h-px bg-border/50" />

                  {/* ══ SPROG ════════════════════════════ */}
                  <section>
                    <SectionHeading icon={Globe} label={da ? "Sprog" : "Language"} />
                    <div className="flex items-center gap-2">
                      {(["da", "en"] as Locale[]).map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setLocale(l)}
                          className={cn(
                            "flex-1 py-2 rounded-lg text-sm font-semibold border transition-all",
                            locale === l
                              ? "bg-brand/10 text-brand border-brand/30"
                              : "bg-muted/40 text-muted-foreground border-border/50 hover:border-border hover:text-foreground"
                          )}
                        >
                          {l === "da" ? "Dansk" : "English"}
                        </button>
                      ))}
                    </div>
                  </section>

                  <div className="h-px bg-border/50" />

                  {/* ══ DATA ════════════════════════════ */}
                  <section>
                    <SectionHeading icon={Database} label={da ? "Data" : "Data"} />
                    <div className="space-y-3">

                      {/* Export */}
                      <a
                        href={`mailto:support@clarity.app?subject=${encodeURIComponent("Anmod om dataeksport / Request data export")}`}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-border/60 bg-muted/30 hover:bg-muted/60 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <Download className="w-3.5 h-3.5 text-muted-foreground" />
                          <div>
                            <p className="text-[13px] font-medium text-foreground/80">{tp.exportBtn}</p>
                            <p className="text-[11px] text-muted-foreground/60">{da ? "Via e-mail — besvares inden 30 dage" : "Via email — responded within 30 days"}</p>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground/40 shrink-0" />
                      </a>

                      {/* GDPR toggle */}
                      <button
                        type="button"
                        onClick={() => setGdprOpen((v) => !v)}
                        className="flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl border border-border/60 bg-muted/30 hover:bg-muted/60 transition-colors text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <Scale className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="text-[13px] font-medium text-foreground/80">{tp.gdpr.title}</span>
                        </div>
                        {gdprOpen ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
                      </button>

                      <AnimatePresence>
                        {gdprOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18 }}
                            className="overflow-hidden"
                          >
                            <div className="px-3.5 py-3 rounded-xl border border-border/40 bg-muted/20 space-y-3">
                              <ul className="space-y-1.5">
                                {tp.gdpr.rights.map((right, i) => (
                                  <li key={i} className="flex items-start gap-1.5 text-[11px] text-foreground/70 leading-snug">
                                    <span className="text-brand mt-0.5 shrink-0">·</span>
                                    <span>{right}</span>
                                  </li>
                                ))}
                              </ul>
                              <div className="border-t border-border/30 pt-2.5 space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] text-muted-foreground/60 font-medium">{tp.gdpr.controller}</span>
                                  <span className="text-[11px] font-medium text-foreground/80">{tp.gdpr.controllerName}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] text-muted-foreground/60 font-medium">{tp.gdpr.cvr}</span>
                                  <span className="text-[11px] font-medium text-foreground/80">{tp.gdpr.cvrNumber}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] text-muted-foreground/60 font-medium">{tp.gdpr.contact}</span>
                                  <span className="text-[11px] font-medium text-foreground/80">{tp.gdpr.contactEmail}</span>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Delete data */}
                      {deleteDataState === "done" ? (
                        <p className="text-xs font-medium text-success px-1">{tp.deleteDataSuccess}</p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteData(true)}
                          disabled={deleteDataState === "deleting"}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-destructive/20 bg-destructive/[0.025] hover:bg-destructive/[0.05] text-destructive/80 hover:text-destructive transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <div className="text-left">
                            <p className="text-[13px] font-medium">{tp.deleteData}</p>
                            <p className="text-[11px] opacity-70">{da ? "Indhold, profiler og historik" : "Content, profiles and history"}</p>
                          </div>
                        </button>
                      )}

                      {/* Delete account */}
                      {deleteAccountState === "done" ? (
                        <p className="text-xs font-medium text-success px-1">{tp.deleteAccountSuccess}</p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAccount(true)}
                          disabled={deleteAccountState === "deleting"}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-destructive/30 bg-destructive/[0.04] hover:bg-destructive/[0.08] text-destructive transition-colors disabled:opacity-50"
                        >
                          <UserX className="w-3.5 h-3.5 shrink-0" />
                          <div className="text-left">
                            <p className="text-[13px] font-semibold">{tp.deleteAccount}</p>
                            <p className="text-[11px] opacity-70">{da ? "Kan ikke fortrydes" : "Cannot be undone"}</p>
                          </div>
                        </button>
                      )}
                    </div>
                  </section>

                  {/* Bottom spacer */}
                  <div className="h-2" />
                </div>
              </div>

              {/* ── Footer: log out ────────────────────── */}
              <div className="shrink-0 border-t border-border/50 p-4">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/5 border border-border/50 hover:border-destructive/20 transition-all"
                >
                  {da ? "Log ud" : "Sign out"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Confirm: delete data */}
      <AlertDialog open={confirmDeleteData} onOpenChange={setConfirmDeleteData}>
        <AlertDialogContent className="rounded-2xl max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{tp.deleteDataConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{tp.deleteDataConfirmText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tp.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={() => { setConfirmDeleteData(false); handleDeleteData(); }}
            >
              {tp.deleteDataConfirmCta}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm: delete account */}
      <AlertDialog open={confirmDeleteAccount} onOpenChange={setConfirmDeleteAccount}>
        <AlertDialogContent className="rounded-2xl max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{tp.deleteAccountConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{tp.deleteAccountConfirmText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tp.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={() => { setConfirmDeleteAccount(false); handleDeleteAccount(); }}
            >
              {tp.deleteAccountConfirmCta}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
