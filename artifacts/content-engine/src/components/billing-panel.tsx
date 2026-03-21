import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, Check, ArrowRight, Crown, AlertTriangle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";
import { useAuth } from "@/hooks/use-auth";
import { PromoCodeInput } from "@/components/promo-code-input";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface BillingPanelProps {
  open: boolean;
  onClose: () => void;
  onPromoSuccess?: (discount: number, unlocked: boolean) => void;
}

export function BillingPanel({ open, onClose, onPromoSuccess }: BillingPanelProps) {
  const { t, locale } = useI18n();
  const tb = t.billing;
  const { user, refreshUsage } = useAuth();
  const [isCheckingOut, setIsCheckingOut] = useState<"monthly" | "annual" | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  if (!user) return null;

  const tier = user.tier;
  const isPro = tier === "pro";
  const isPromo = tier === "promo";
  const isLimited = tier === "limited";
  const isLocked = tier === "locked";

  const planLabel = isPro
    ? `${tb.pro} · ${user.subscriptionPlan === "annual" ? tb.annual : tb.monthly}`
    : isPromo
    ? tb.promo
    : isLimited
    ? tb.trialLimited
    : isLocked
    ? tb.locked
    : tb.trialActive;

  const planColor = isPro || isPromo
    ? "text-success bg-success-muted border-success-border"
    : isLocked
    ? "text-destructive bg-destructive/8 border-destructive/20"
    : isLimited
    ? "text-upgrade bg-upgrade-muted border-upgrade-border"
    : "text-brand bg-brand-muted border-brand-border";

  const handleOpenPortal = async () => {
    setIsOpeningPortal(true);
    setPortalError(null);
    try {
      const r = await fetch("/api/billing/portal", {
        method: "POST",
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) {
        setPortalError(data.error ?? (locale === "da" ? "Noget gik galt. Prøv igen." : "Something went wrong."));
        return;
      }
      if (data.url) window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      setPortalError(locale === "da" ? "Kunne ikke åbne abonnementsportal." : "Could not open subscription portal.");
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
      if (!r.ok) {
        setCheckoutError(data.error ?? (locale === "da" ? "Noget gik galt. Prøv igen." : "Something went wrong."));
        return;
      }
      if (data.url) window.location.href = data.url;
    } catch {
      setCheckoutError(locale === "da" ? "Kunne ikke forbinde til betalingstjenesten." : "Could not connect to payment service.");
    } finally {
      setIsCheckingOut(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Centered modal */}
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="pointer-events-auto w-full bg-card rounded-2xl shadow-2xl border border-border flex flex-col"
              style={{ maxWidth: isPro || isPromo ? 420 : 680 }}
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between shrink-0">
                <h2 className="text-sm font-bold">{tb.title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-5">

                {/* ── PRO / PROMO VIEW ─────────────────────────────── */}
                {(isPro || isPromo) && (
                  <div className="space-y-4">
                    {/* Plan badge */}
                    <div className={cn("flex items-center gap-3 px-4 py-3 rounded-xl border", planColor)}>
                      <Crown className="w-4 h-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{planLabel}</p>
                        {isPro && user.subscriptionStatus && (
                          <p className="text-[11px] opacity-70">
                            {tb.statusLabel[user.subscriptionStatus as keyof typeof tb.statusLabel] ?? user.subscriptionStatus}
                          </p>
                        )}
                        {isPromo && user.promoCode && (
                          <p className="text-[11px] opacity-70">Kode: {user.promoCode}</p>
                        )}
                      </div>
                    </div>

                    {/* Manage button */}
                    {isPro && (
                      <>
                        <Button
                          variant="outline"
                          className="w-full gap-2"
                          disabled={isOpeningPortal}
                          onClick={handleOpenPortal}
                        >
                          {isOpeningPortal && (
                            <span className="w-3.5 h-3.5 border-2 border-muted-foreground/20 border-t-muted-foreground/60 rounded-full animate-spin shrink-0" />
                          )}
                          {isOpeningPortal
                            ? (locale === "da" ? "Åbner portal…" : "Opening portal…")
                            : tb.manage}
                        </Button>
                        {portalError && (
                          <div className="flex items-start gap-2 px-3 py-2.5 bg-destructive/8 border border-destructive/20 rounded-xl">
                            <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0 mt-0.5" />
                            <p className="text-[11px] text-destructive leading-snug">{portalError}</p>
                          </div>
                        )}
                        <p className="text-center text-[10px] text-muted-foreground/60">
                          {locale === "da"
                            ? "Skift kort, se fakturaer eller opsig abonnement via Stripe."
                            : "Change card, view invoices or cancel via Stripe."}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* ── TRIAL / LIMITED / LOCKED VIEW ────────────────── */}
                {!isPro && !isPromo && (
                  <div className="grid grid-cols-2 gap-5">

                    {/* Left: current plan + features + promo */}
                    <div className="space-y-4">
                      {/* Current plan badge */}
                      <div className={cn("flex items-center gap-2.5 px-3 py-2.5 rounded-xl border", planColor)}>
                        {isLocked
                          ? <AlertTriangle className="w-4 h-4 shrink-0" />
                          : <Zap className="w-4 h-4 shrink-0" />
                        }
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{planLabel}</p>
                          <p className="text-[11px] opacity-70">{user.generationsUsed} {locale === "da" ? "genereringer brugt" : "generations used"}</p>
                        </div>
                      </div>

                      {/* Features */}
                      <div className="bg-muted/40 rounded-xl p-3.5 space-y-2">
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          {tb.features.title}
                        </p>
                        {tb.features.list.map((f) => (
                          <div key={f} className="flex items-center gap-2">
                            <div className="w-3.5 h-3.5 rounded-full bg-success-muted flex items-center justify-center shrink-0">
                              <Check className="w-2 h-2 text-success" />
                            </div>
                            <span className="text-[12.5px] text-foreground/80 leading-tight">{f}</span>
                          </div>
                        ))}
                      </div>

                      {/* Promo code */}
                      <PromoCodeInput
                        existingCode={user.promoCode}
                        existingDiscount={user.promoDiscount}
                        existingUnlocked={user.promoUnlocked}
                        existingBonusGenerations={user.bonusGenerations ?? 0}
                        onSuccess={async (discount, unlocked) => {
                          await refreshUsage();
                          onPromoSuccess?.(discount, unlocked);
                          if (unlocked) onClose();
                        }}
                      />
                    </div>

                    {/* Right: upgrade + student */}
                    <div className="space-y-3">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {tb.upgradeToPro}
                      </p>

                      {/* Annual */}
                      <button
                        type="button"
                        onClick={() => handleCheckout("annual")}
                        disabled={isCheckingOut !== null}
                        className="w-full flex items-center justify-between px-4 py-3.5 bg-brand text-brand-foreground rounded-lg hover:bg-brand/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors [box-shadow:0_2px_10px_rgba(76,111,255,0.25)]"
                      >
                        <div className="text-left">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold">{tb.annual}</p>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 bg-white/20 text-white rounded-full uppercase tracking-wide">
                              {tb.saveAnnual}
                            </span>
                          </div>
                          <p className="text-xs opacity-80">{tb.priceAnnual}</p>
                        </div>
                        {isCheckingOut === "annual"
                          ? <span className="w-4 h-4 border-2 border-brand-foreground/30 border-t-brand-foreground rounded-full animate-spin shrink-0" />
                          : <ArrowRight className="w-4 h-4 shrink-0" />}
                      </button>

                      {/* Monthly */}
                      <button
                        type="button"
                        onClick={() => handleCheckout("monthly")}
                        disabled={isCheckingOut !== null}
                        className="w-full flex items-center justify-between px-4 py-3 bg-muted/60 hover:bg-muted disabled:opacity-60 disabled:cursor-not-allowed rounded-lg border border-border/60 hover:border-border transition-all"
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

                      {/* Student / unemployed */}
                      <div className="border border-border/60 bg-muted/40 rounded-lg p-3 space-y-2.5">
                        <div>
                          <p className="text-[12.5px] font-bold text-foreground">{tb.studentLabel}</p>
                          <p className="text-[11.5px] text-muted-foreground leading-relaxed mt-0.5">
                            {tb.studentInfo}
                          </p>
                        </div>
                        <a
                          href="https://www.linkedin.com/in/richardtdeleuran/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-2 w-full py-2 rounded-lg bg-[#0077B5] hover:bg-[#005d91] active:bg-[#004e7c] transition-colors"
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="white">
                            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                          </svg>
                          <span className="text-[12px] font-bold text-white">{tb.studentLinkedIn}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
