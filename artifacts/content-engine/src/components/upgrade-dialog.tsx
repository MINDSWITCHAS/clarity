import { useState } from "react";
import { Lock, Sparkles, Check, ArrowRight, X, Zap } from "lucide-react";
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
  onClose: () => void;
  onPromoSuccess?: (discount: number, unlocked: boolean) => void;
}

export function UpgradeDialog({
  mode,
  generationsUsed,
  promoCode,
  promoDiscount = 0,
  promoUnlocked = false,
  onClose,
  onPromoSuccess,
}: UpgradeDialogProps) {
  const { t } = useI18n();
  const tb = t.billing;
  const isLocked = mode === "locked";
  const [selectedPlan, setSelectedPlan] = useState<BillingPlan>("monthly");
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const limitedUsed = Math.max(0, generationsUsed - 5);
  const limitedLeft = Math.max(0, 5 - limitedUsed);

  const statusTitle = isLocked
    ? "Trial complete"
    : mode === "entering-limited"
    ? "Full trial used"
    : "Limited mode active";

  const statusSubtitle = isLocked
    ? "You've used all 10 trial generations."
    : mode === "entering-limited"
    ? `You've used all 5 full generations. ${limitedLeft} limited ${limitedLeft === 1 ? "use" : "uses"} remaining.`
    : `${limitedLeft} limited ${limitedLeft === 1 ? "use" : "uses"} remaining — content is restricted.`;

  const monthlyPrice = 29;
  const annualPrice = 290;
  const monthlyFromAnnual = Math.round(annualPrice / 12);

  const discountedMonthly = promoDiscount ? Math.round(monthlyPrice * (1 - promoDiscount / 100) * 100) / 100 : monthlyPrice;
  const discountedAnnual = promoDiscount ? Math.round(annualPrice * (1 - promoDiscount / 100) * 100) / 100 : annualPrice;

  const handleCheckout = async () => {
    setIsCheckingOut(true);
    try {
      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: selectedPlan }),
        credentials: "include",
      });
      const data = await r.json();
      if (data.url) {
        if (data.mode === "mailto") {
          window.location.href = data.url;
        } else {
          window.open(data.url, "_blank");
        }
      }
    } catch {
      // fallback
      window.location.href = `mailto:upgrade@contentengine.app?subject=Upgrade%20Content%20Engine`;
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
          className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          onClick={isLocked ? undefined : onClose}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="relative z-10 bg-card rounded-2xl border border-border shadow-2xl w-full max-w-md overflow-hidden"
        >
          {!isLocked && (
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors z-10"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="p-6 pb-5 space-y-5">
            {/* Status header */}
            <div className="flex items-start gap-4">
              <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center shrink-0", isLocked ? "bg-destructive/10" : "bg-upgrade-muted")}>
                {isLocked
                  ? <Lock className="w-5 h-5 text-destructive" />
                  : <Sparkles className="w-5 h-5 text-upgrade" />
                }
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">{statusTitle}</h2>
                <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">{statusSubtitle}</p>
              </div>
            </div>

            {/* Pro features */}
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

            {/* Promo code */}
            {!promoUnlocked && (
              <PromoCodeInput
                existingCode={promoCode}
                existingDiscount={promoDiscount}
                existingUnlocked={promoUnlocked}
                onSuccess={(discount, unlocked) => {
                  onPromoSuccess?.(discount, unlocked);
                  if (unlocked) onClose();
                }}
              />
            )}

            {/* If promo unlocked — show success */}
            {promoUnlocked && (
              <div className="flex items-center gap-2.5 px-3 py-2.5 bg-success-muted border border-success-border rounded-xl">
                <div className="w-7 h-7 rounded-lg bg-success/15 flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4 text-success" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{t.promo.valid100}</p>
                  <p className="text-[11px] text-muted-foreground">Full access is active on your account</p>
                </div>
              </div>
            )}

            {/* Plan selection + checkout */}
            {!promoUnlocked && (
              <div className="space-y-3">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {tb.upgradeToPro}
                </p>

                {/* Plan toggle */}
                <div className="grid grid-cols-2 gap-2">
                  {(["monthly", "annual"] as BillingPlan[]).map((plan) => {
                    const isSelected = selectedPlan === plan;
                    const label = plan === "monthly" ? tb.monthly : tb.annual;
                    const basePrice = plan === "monthly" ? monthlyPrice : annualPrice;
                    const discPrice = plan === "monthly" ? discountedMonthly : discountedAnnual;
                    const hasDiscount = promoDiscount > 0;

                    return (
                      <button
                        key={plan}
                        type="button"
                        onClick={() => setSelectedPlan(plan)}
                        className={cn(
                          "relative rounded-xl border p-3 text-left transition-all",
                          isSelected
                            ? "border-upgrade bg-upgrade-muted ring-1 ring-upgrade/30"
                            : "border-border/60 hover:border-border hover:bg-muted/30"
                        )}
                      >
                        {plan === "annual" && (
                          <span className="absolute -top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full uppercase tracking-wide">
                            {tb.saveAnnual}
                          </span>
                        )}
                        <p className="text-[11px] font-semibold text-muted-foreground mb-0.5">{label}</p>
                        {hasDiscount ? (
                          <div>
                            <p className="text-[10px] text-muted-foreground/60 line-through">€{basePrice}</p>
                            <p className="text-sm font-bold text-foreground">
                              €{discPrice}
                              <span className="text-[10px] font-normal text-muted-foreground ml-0.5">
                                {plan === "monthly" ? "/mo" : "/yr"}
                              </span>
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm font-bold text-foreground">
                            €{plan === "monthly" ? monthlyPrice : annualPrice}
                            <span className="text-[10px] font-normal text-muted-foreground ml-0.5">
                              {plan === "monthly" ? "/mo" : `/yr · €${monthlyFromAnnual}/mo`}
                            </span>
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                <Button
                  className="w-full gap-2 h-10 font-semibold bg-upgrade text-upgrade-foreground border-upgrade hover:bg-upgrade/90"
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                >
                  {tb.checkout.contactUs}
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <p className="text-center text-[10px] text-muted-foreground/60">{tb.checkout.note}</p>
              </div>
            )}

            {/* Close for promo-unlocked */}
            {promoUnlocked && (
              <Button className="w-full h-10" onClick={onClose}>
                {tb.close}
              </Button>
            )}

            {/* Continue in limited mode */}
            {!isLocked && !promoUnlocked && (
              <Button variant="ghost" className="w-full h-9 text-sm text-muted-foreground" onClick={onClose}>
                {mode === "entering-limited"
                  ? `Continue with ${limitedLeft} limited ${limitedLeft === 1 ? "use" : "uses"}`
                  : "Continue in limited mode"}
              </Button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
