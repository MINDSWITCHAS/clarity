import { useState } from "react";
import { Lock, Sparkles, Check, ArrowRight, X, Zap, AlertCircle } from "lucide-react";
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
  const isEnteringLimited = mode === "entering-limited";
  const isLimited = mode === "limited";
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const limitedUsed = Math.max(0, generationsUsed - 5);
  const limitedLeft = Math.max(0, 5 - limitedUsed);

  const progressionText = (tb.progressionReminder as string).replace("{count}", String(generationsUsed));

  const handleCheckout = async () => {
    setIsCheckingOut(true);
    try {
      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "monthly" }),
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
      window.location.href = `mailto:upgrade@contentengine.app?subject=Start%20abonnement`;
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
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="relative z-10 bg-card rounded-2xl border border-border shadow-2xl w-full max-w-[420px] overflow-hidden"
        >
          {/* Close button — non-locked only */}
          {!isLocked && !promoUnlocked && (
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors z-10"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="p-6 space-y-5">

            {/* Promo unlocked state */}
            {promoUnlocked ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 px-4 py-3.5 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                    <Zap className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t.promo.valid100}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Fuld adgang er aktiv på din konto</p>
                  </div>
                </div>
                <Button className="w-full h-11" onClick={onClose}>{tb.close}</Button>
              </div>
            ) : (
              <>
                {/* Header: icon + headline */}
                <div className="flex items-start gap-3.5">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5",
                    isLocked ? "bg-destructive/10" : "bg-upgrade-muted"
                  )}>
                    {isLocked
                      ? <Lock className="w-5 h-5 text-destructive" />
                      : <Sparkles className="w-5 h-5 text-upgrade" />
                    }
                  </div>
                  <div>
                    <h2 className="text-[15px] font-bold text-foreground leading-snug">
                      {tb.headline}
                    </h2>
                    <p className="text-[12px] text-muted-foreground mt-1 leading-relaxed">
                      {tb.subheadline}
                    </p>
                  </div>
                </div>

                {/* Progression reminder */}
                {generationsUsed > 0 && (
                  <div className="flex items-center gap-2 px-3 py-2.5 bg-muted/50 border border-border/50 rounded-xl">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <p className="text-[11px] text-muted-foreground font-medium">{progressionText}</p>
                  </div>
                )}

                {/* Loss aversion: what they're missing (limited mode only) */}
                {(isLimited || isEnteringLimited) && (
                  <div className="bg-amber-50/80 border border-amber-200/60 rounded-xl px-3.5 py-3">
                    <div className="flex items-center gap-1.5 mb-2">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-wide">
                        {tb.whatYouMiss}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      {(tb.missingFeatures as string[]).map((f) => (
                        <div key={f} className="flex items-center gap-2">
                          <div className="w-3.5 h-3.5 rounded-full border border-amber-300 flex items-center justify-center shrink-0">
                            <X className="w-2 h-2 text-amber-500" />
                          </div>
                          <span className="text-[12px] text-amber-800">{f}</span>
                        </div>
                      ))}
                      {isEnteringLimited && (
                        <p className="text-[11px] text-amber-600 mt-1.5">
                          {limitedLeft} begrænsede {limitedLeft === 1 ? "generering" : "genereringer"} tilbage
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Value props */}
                <div className="bg-muted/30 border border-border/40 rounded-xl px-4 py-3.5">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">
                    {tb.features.title}
                  </p>
                  <div className="space-y-2.5">
                    {(tb.features.list as string[]).map((f) => (
                      <div key={f} className="flex items-center gap-2.5">
                        <div className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 text-emerald-600" />
                        </div>
                        <span className="text-[13px] text-foreground/80 font-medium">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Promo code input */}
                <PromoCodeInput
                  existingCode={promoCode}
                  existingDiscount={promoDiscount}
                  existingUnlocked={promoUnlocked}
                  onSuccess={(discount, unlocked) => {
                    onPromoSuccess?.(discount, unlocked);
                    if (unlocked) onClose();
                  }}
                />

                {/* Price + CTA block */}
                <div className="space-y-2.5">
                  {/* Price row */}
                  <div className="flex items-baseline justify-between px-1">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
                      {tb.pricePro}
                    </span>
                    <span className="text-sm font-bold text-foreground">
                      {promoDiscount > 0
                        ? <>
                            <span className="line-through text-muted-foreground/50 mr-1.5 font-normal text-xs">€19</span>
                            €{Math.round(19 * (1 - promoDiscount / 100))} / md
                          </>
                        : tb.priceDisplay
                      }
                    </span>
                  </div>

                  {/* Primary CTA */}
                  <Button
                    className="w-full h-12 text-[14px] font-bold gap-2 bg-upgrade text-upgrade-foreground border-upgrade hover:bg-upgrade/90 shadow-sm"
                    onClick={handleCheckout}
                    disabled={isCheckingOut}
                  >
                    {isCheckingOut ? "…" : tb.ctaPrimary}
                    {!isCheckingOut && <ArrowRight className="w-4 h-4" />}
                  </Button>

                  {/* Trust signal */}
                  <p className="text-center text-[11px] text-muted-foreground/60">{tb.trust}</p>
                </div>

                {/* Secondary: continue limited (non-locked only) */}
                {!isLocked && (
                  <Button
                    variant="ghost"
                    className="w-full h-9 text-[12px] text-muted-foreground hover:text-foreground"
                    onClick={onClose}
                  >
                    {isLocked ? "" : tb.ctaLimited}
                  </Button>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
