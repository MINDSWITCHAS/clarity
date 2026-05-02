import { useState } from "react";
import { Lock, Sparkles, Check, ArrowRight, X, Zap, Star, ChevronDown, Info, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useI18n } from "@/i18n/use-i18n";
import { PromoCodeInput } from "@/components/promo-code-input";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type UpgradeMode = "entering-limited" | "limited" | "locked";
type BillingPlan = "monthly" | "annual";

interface UpgradeDialogProps {
  mode: UpgradeMode;
  generationsUsed: number;
  promoCode?: string | null;
  promoDiscount?: number;
  promoUnlocked?: boolean;
  bonusGenerations?: number;
  onClose: () => void;
  onPromoSuccess?: (discount: number, unlocked: boolean) => void;
}

export function UpgradeDialog({
  mode,
  generationsUsed,
  promoCode,
  promoDiscount = 0,
  promoUnlocked = false,
  bonusGenerations = 0,
  onClose,
  onPromoSuccess,
}: UpgradeDialogProps) {
  const { t, locale } = useI18n();
  const tb = t.billing;
  const isLocked = mode === "locked";
  const [selectedPlan, setSelectedPlan] = useState<BillingPlan>("annual");
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [promoOpen, setPromoOpen] = useState(false);
  const [studentOpen, setStudentOpen] = useState(false);

  // Trial counter
  const fullUsed = Math.min(generationsUsed, 3);
  const fullLeft = Math.max(0, 3 - fullUsed);
  const limitedUsed = Math.max(0, Math.min(generationsUsed - 3, 3));
  const limitedLeft = Math.max(0, 3 - limitedUsed);

  const handleCheckout = async () => {
    setIsCheckingOut(true);
    setCheckoutError(null);
    try {
      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: selectedPlan }),
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) {
        setCheckoutError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setCheckoutError("Could not connect to payment service. Please try again.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={isLocked ? undefined : onClose}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 12 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="relative z-10 bg-card rounded-2xl border border-border/60 shadow-xl w-full max-w-[896px] max-h-[95vh] overflow-x-hidden overflow-y-auto"
        >
          {!isLocked && !promoUnlocked && (
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors z-10"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Promo unlocked state */}
          {promoUnlocked ? (
            <div className="p-7 space-y-4">
              <div className="flex items-center gap-3 px-4 py-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                  <Zap className="w-[18px] h-[18px] text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{t.promo.valid100}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Fuld adgang er aktiv på din konto</p>
                </div>
              </div>
              <Button className="w-full h-11" onClick={onClose}>{tb.close}</Button>
            </div>
          ) : (
            <div className="p-5 sm:p-7 space-y-5">

              {/* Header */}
              <div className="pr-8">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className={cn(
                    "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                    isLocked ? "bg-destructive/10" : "bg-brand/10"
                  )}>
                    {isLocked
                      ? <Lock className="w-4 h-4 text-destructive" />
                      : <Sparkles className="w-4 h-4 text-brand" />
                    }
                  </div>
                  <h2 className="text-xl font-bold text-foreground leading-tight tracking-tight">
                    {tb.headline}
                  </h2>
                </div>
                <p className="text-[13px] font-semibold text-brand/70 mb-1 tracking-tight">
                  {tb.subheadline}
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {tb.intro}
                </p>
              </div>

              {/* Trial counter */}
              {generationsUsed < 6 && (
                <div className="flex items-center gap-3 px-4 py-3 bg-muted/50 border border-border/40 rounded-2xl">
                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                        {(tb.trialLeftFull as string).replace("{n}", String(fullLeft))}
                      </span>
                      <div className="flex gap-1">
                        {[0, 1, 2].map((i) => (
                          <div key={i} className={cn(
                            "w-5 h-1.5 rounded-full transition-colors",
                            i < fullUsed ? "bg-brand" : "bg-muted-foreground/20"
                          )} />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                        {(tb.trialLeftLimited as string).replace("{n}", String(limitedLeft))}
                      </span>
                      <div className="flex gap-1">
                        {[0, 1, 2].map((i) => (
                          <div key={i} className={cn(
                            "w-5 h-1.5 rounded-full transition-colors",
                            i < limitedUsed ? "bg-amber-400" : "bg-muted-foreground/20"
                          )} />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {generationsUsed >= 6 && (
                <div className="flex items-center gap-2 px-4 py-3 bg-destructive/5 border border-destructive/20 rounded-2xl">
                  <div className="w-2 h-2 rounded-full bg-destructive shrink-0" />
                  <p className="text-sm font-semibold text-destructive">{tb.trialUsedAll as string}</p>
                </div>
              )}

              {/* Plan cards — side by side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                {/* Monthly */}
                <button
                  type="button"
                  onClick={() => setSelectedPlan("monthly")}
                  className={cn(
                    "relative rounded-2xl border-2 p-4 text-left transition-all duration-150",
                    selectedPlan === "monthly"
                      ? "border-foreground/30 bg-muted/40 ring-1 ring-foreground/10 shadow-sm"
                      : "border-border/50 bg-card hover:border-border hover:shadow-sm"
                  )}
                >
                  {selectedPlan === "monthly" && (
                    <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-foreground/80 flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-3">
                    {tb.planMonthlyLabel}
                  </p>
                  <p className="text-2xl font-bold text-foreground leading-none">
                    {tb.priceMonthlyFull}
                  </p>
                </button>

                {/* Annual — recommended */}
                <button
                  type="button"
                  onClick={() => setSelectedPlan("annual")}
                  className={cn(
                    "relative rounded-2xl border-2 p-4 text-left transition-all duration-150 overflow-hidden",
                    selectedPlan === "annual"
                      ? "border-brand bg-brand/[0.06] ring-2 ring-brand/20 shadow-sm"
                      : "border-brand/30 bg-brand/[0.02] hover:border-brand/60 hover:shadow-sm"
                  )}
                >
                  <span className="absolute top-0 right-0 flex items-center gap-0.5 text-[9px] font-bold px-2.5 py-1 bg-brand text-brand-foreground rounded-bl-xl rounded-tr-2xl uppercase tracking-wide">
                    <Star className="w-2.5 h-2.5 fill-current" />
                    {tb.annualBadge}
                  </span>
                  {selectedPlan === "annual" && (
                    <div className="absolute top-9 right-3 w-5 h-5 rounded-full bg-brand flex items-center justify-center">
                      <Check className="w-3 h-3 text-brand-foreground" />
                    </div>
                  )}
                  <p className="text-[11px] font-bold text-brand/60 uppercase tracking-widest mb-3">
                    {tb.planAnnualLabel}
                  </p>
                  <p className="text-2xl font-bold text-foreground leading-none">
                    {tb.priceAnnualMonthly}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    {tb.priceAnnualFull}
                    {" · "}
                    <span className="text-emerald-600 font-semibold">{tb.annualSavings}</span>
                  </p>
                </button>
              </div>

              {/* Feature list */}
              <div className="bg-muted/30 border border-border/40 rounded-2xl px-5 py-4">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">
                  {tb.features.title}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                  {(tb.features.list as readonly string[]).map((f) => (
                    <div key={f} className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 text-emerald-600" />
                      </div>
                      <span className="text-xs text-foreground/80 font-medium leading-tight">{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* CTA */}
              <div className="space-y-2.5">
                {checkoutError && (
                  <div className="flex items-start gap-2 px-4 py-3 bg-destructive/8 border border-destructive/20 rounded-xl">
                    <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                    <p className="text-xs text-destructive leading-snug">{checkoutError}</p>
                  </div>
                )}
                <Button
                  className="w-full h-12 text-[14px] font-bold gap-2 bg-brand text-brand-foreground hover:bg-brand/90 shadow-sm [box-shadow:0_2px_14px_rgba(37,99,235,0.25)] disabled:opacity-60"
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                >
                  {isCheckingOut
                    ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-brand-foreground/30 border-t-brand-foreground rounded-full animate-spin" />{tb.loadingCheckout}</span>
                    : <><span>{tb.ctaPrimary}</span><ArrowRight className="w-4 h-4" /></>
                  }
                </Button>
                <p className="text-center text-[11px] text-muted-foreground/60">{tb.trust}</p>
              </div>

              {/* Promo code — secondary, collapsible */}
              <div>
                <button
                  type="button"
                  onClick={() => setPromoOpen((v) => !v)}
                  className="flex items-center gap-1.5 text-[12px] text-muted-foreground/60 hover:text-muted-foreground transition-colors mx-auto"
                >
                  <span>{tb.enterPromoCode}</span>
                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", promoOpen ? "rotate-180" : "")} />
                </button>
                <AnimatePresence>
                  {promoOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden mt-3"
                    >
                      <PromoCodeInput
                        existingCode={promoCode}
                        existingDiscount={promoDiscount}
                        existingUnlocked={promoUnlocked}
                        existingBonusGenerations={bonusGenerations}
                        onSuccess={(discount, unlocked) => {
                          onPromoSuccess?.(discount, unlocked);
                          if (unlocked) onClose();
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Student / unemployed — tertiary, clearly secondary */}
              <div className="border-t border-border/30 pt-3">
                <button
                  type="button"
                  onClick={() => setStudentOpen((v) => !v)}
                  className="flex items-center gap-1.5 text-[12px] text-muted-foreground/55 hover:text-muted-foreground transition-colors mx-auto"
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
                          href="https://www.linkedin.com/in/richardtdeleuran/"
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

              {/* Secondary — continue limited */}
              {!isLocked && (
                <Button
                  variant="ghost"
                  className="w-full h-9 text-[12px] text-muted-foreground hover:text-foreground"
                  onClick={onClose}
                >
                  {tb.ctaLimited}
                </Button>
              )}

            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
