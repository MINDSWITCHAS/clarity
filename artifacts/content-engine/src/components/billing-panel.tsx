import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, Check, ArrowRight, Crown, AlertTriangle, Info, AlertCircle } from "lucide-react";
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
  const [studentOpen, setStudentOpen] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState<"monthly" | "annual" | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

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
    ? "text-green-700 bg-green-50 border-green-200"
    : isLocked
    ? "text-red-700 bg-red-50 border-red-200"
    : isLimited
    ? "text-amber-700 bg-amber-50 border-amber-200"
    : "text-blue-700 bg-blue-50 border-blue-200";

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
        setCheckoutError(data.error ?? (locale === "da" ? "Noget gik galt. Prøv igen." : "Something went wrong. Please try again."));
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setCheckoutError(locale === "da" ? "Kunne ikke forbinde til betalingstjenesten. Prøv igen." : "Could not connect to payment service. Please try again.");
    } finally {
      setIsCheckingOut(null);
    }
  };

  return (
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
            className="fixed left-56 top-0 bottom-0 z-50 w-80 bg-card border-r border-border shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between">
              <h2 className="text-sm font-bold">{tb.title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Current plan */}
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {tb.currentPlan}
                </p>
                <div className={cn("flex items-center gap-2.5 px-3 py-2.5 rounded-xl border", planColor)}>
                  {isPro || isPromo
                    ? <Crown className="w-4 h-4 shrink-0" />
                    : isLocked
                    ? <AlertTriangle className="w-4 h-4 shrink-0" />
                    : <Zap className="w-4 h-4 shrink-0" />
                  }
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{planLabel}</p>
                    {!isPro && !isPromo && (
                      <p className="text-[11px] opacity-70">
                        {user.generationsUsed} generations used
                      </p>
                    )}
                    {isPro && user.subscriptionStatus && (
                      <p className="text-[11px] opacity-70">
                        {tb.statusLabel[user.subscriptionStatus as keyof typeof tb.statusLabel] ?? user.subscriptionStatus}
                      </p>
                    )}
                    {isPromo && user.promoCode && (
                      <p className="text-[11px] opacity-70">Code: {user.promoCode}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Pro features */}
              {!isPro && (
                <div className="bg-muted/40 rounded-xl p-4">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {tb.features.title}
                  </p>
                  <div className="space-y-2">
                    {tb.features.list.map((f) => (
                      <div key={f} className="flex items-center gap-2.5">
                        <div className="w-4 h-4 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 text-green-600" />
                        </div>
                        <span className="text-sm text-foreground/80">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Upgrade options */}
              {!isPro && !isPromo && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                    {tb.upgradeToPro}
                  </p>
                  {/* Annual — primary */}
                  <button
                    type="button"
                    onClick={() => handleCheckout("annual")}
                    disabled={isCheckingOut !== null}
                    className="w-full flex items-center justify-between px-4 py-3.5 bg-brand text-brand-foreground rounded-2xl hover:bg-brand/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-sm [box-shadow:0_2px_10px_rgba(37,99,235,0.25)]"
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
                      : <ArrowRight className="w-4 h-4 shrink-0" />
                    }
                  </button>
                  {/* Monthly — secondary */}
                  <button
                    type="button"
                    onClick={() => handleCheckout("monthly")}
                    disabled={isCheckingOut !== null}
                    className="w-full flex items-center justify-between px-4 py-3 bg-muted/60 hover:bg-muted disabled:opacity-60 disabled:cursor-not-allowed rounded-2xl border border-border/60 hover:border-border transition-all"
                  >
                    <div className="text-left">
                      <p className="text-sm font-semibold">{tb.monthly}</p>
                      <p className="text-xs text-muted-foreground">{tb.priceMonthly}</p>
                    </div>
                    {isCheckingOut === "monthly"
                      ? <span className="w-4 h-4 border-2 border-muted-foreground/20 border-t-muted-foreground/60 rounded-full animate-spin shrink-0" />
                      : <ArrowRight className="w-4 h-4 shrink-0 text-muted-foreground" />
                    }
                  </button>
                  {checkoutError && (
                    <div className="flex items-start gap-2 px-3 py-2.5 bg-destructive/8 border border-destructive/20 rounded-xl">
                      <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0 mt-0.5" />
                      <p className="text-[11px] text-destructive leading-snug">{checkoutError}</p>
                    </div>
                  )}
                  <p className="text-center text-[10px] text-muted-foreground/60">{tb.checkout.note}</p>
                </div>
              )}

              {/* Pro: manage */}
              {isPro && (
                <div>
                  <Button
                    variant="outline"
                    className="w-full gap-2"
                    onClick={() => window.open("mailto:support@contentengine.app?subject=Manage%20Subscription", "_blank")}
                  >
                    {tb.manage}
                  </Button>
                </div>
              )}

              {/* Promo code */}
              {!isPro && (
                <PromoCodeInput
                  existingCode={user.promoCode}
                  existingDiscount={user.promoDiscount}
                  existingUnlocked={user.promoUnlocked}
                  onSuccess={async (discount, unlocked) => {
                    await refreshUsage();
                    onPromoSuccess?.(discount, unlocked);
                    if (unlocked) onClose();
                  }}
                />
              )}

              {/* Student / unemployed */}
              {!isPro && (
                <div className="border-t border-border/30 pt-4">
                  <button
                    type="button"
                    onClick={() => setStudentOpen((v) => !v)}
                    className="flex items-center gap-1.5 text-[12px] text-muted-foreground/55 hover:text-muted-foreground transition-colors"
                  >
                    <span>{tb.studentLabel}</span>
                    <Info className="w-3 h-3 shrink-0" />
                  </button>
                  <AnimatePresence>
                    {studentOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden mt-3"
                      >
                        <div className="bg-muted/40 border border-border/40 rounded-xl px-4 py-3.5 space-y-3">
                          <p className="text-[12.5px] text-muted-foreground leading-relaxed">
                            {tb.studentInfo}
                          </p>
                          <a
                            href="https://www.linkedin.com/in/malthe-lau-petersen"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 w-fit px-3 py-1.5 rounded-lg bg-[#0077B5]/10 hover:bg-[#0077B5]/15 border border-[#0077B5]/20 transition-colors"
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="#0077B5">
                              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                            </svg>
                            <span className="text-[12px] font-semibold text-[#0077B5]">{tb.studentLinkedIn}</span>
                          </a>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
