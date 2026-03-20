import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, Check, ArrowRight, Crown, AlertTriangle } from "lucide-react";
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
  const { t } = useI18n();
  const tb = t.billing;
  const { user, refreshUsage } = useAuth();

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
    try {
      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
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
      window.location.href = `mailto:upgrade@contentengine.app?subject=Upgrade%20Content%20Engine`;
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
                    className="w-full flex items-center justify-between px-4 py-3.5 bg-brand text-brand-foreground rounded-2xl hover:bg-brand/90 transition-colors shadow-sm [box-shadow:0_2px_10px_rgba(37,99,235,0.25)]"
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
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                  {/* Monthly — secondary */}
                  <button
                    type="button"
                    onClick={() => handleCheckout("monthly")}
                    className="w-full flex items-center justify-between px-4 py-3 bg-muted/60 hover:bg-muted rounded-2xl border border-border/60 hover:border-border transition-all"
                  >
                    <div className="text-left">
                      <p className="text-sm font-semibold">{tb.monthly}</p>
                      <p className="text-xs text-muted-foreground">{tb.priceMonthly}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 shrink-0 text-muted-foreground" />
                  </button>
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
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
