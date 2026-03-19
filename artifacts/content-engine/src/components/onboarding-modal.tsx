import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight, ArrowLeft, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const LS_KEY = "ce-onboarding-done";

export function useOnboarding() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(LS_KEY)) setShow(true);
    } catch {
      setShow(true);
    }
  }, []);

  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem(LS_KEY, "1"); } catch {}
  };

  const reopen = () => setShow(true);

  return { show, dismiss, reopen };
}

const STEP_ICONS = ["✦", "◈", "❯", "⊞", "✓"];

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

export function OnboardingModal({ open, onClose }: OnboardingModalProps) {
  const { t } = useI18n();
  const to = t.onboarding;
  const [step, setStep] = useState(0);
  const total = to.steps.length;
  const current = to.steps[step];

  const handleNext = () => {
    if (step < total - 1) setStep((s) => s + 1);
    else {
      try { localStorage.setItem(LS_KEY, "1"); } catch {}
      onClose();
    }
  };

  const handleBack = () => {
    if (step > 0) setStep((s) => s - 1);
  };

  const handleSkip = () => {
    try { localStorage.setItem(LS_KEY, "1"); } catch {}
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={handleSkip}
      />

      <motion.div
        key="modal"
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-10 bg-card rounded-2xl border border-border shadow-2xl w-full max-w-sm overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-0 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center shrink-0">
              <Zap className="w-3.5 h-3.5 text-primary-foreground" />
            </div>
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              {to.stepOf.replace("{current}", String(step + 1)).replace("{total}", String(total))}
            </span>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Progress dots */}
        <div className="px-6 pt-4 flex gap-1.5">
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-1 rounded-full flex-1 transition-all duration-300",
                i <= step ? "bg-primary" : "bg-muted"
              )}
            />
          ))}
        </div>

        {/* Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="px-6 pt-6 pb-2"
          >
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
              <span className="text-lg text-primary">{STEP_ICONS[step]}</span>
            </div>
            <h2 className="text-base font-bold text-foreground mb-2">{current?.title}</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{current?.body}</p>
          </motion.div>
        </AnimatePresence>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {step > 0 ? (
              <Button variant="ghost" size="sm" onClick={handleBack} className="h-8 gap-1 text-xs text-muted-foreground">
                <ArrowLeft className="w-3.5 h-3.5" />
                {to.back}
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={handleSkip} className="h-8 text-xs text-muted-foreground">
                {to.skip}
              </Button>
            )}
          </div>

          <Button size="sm" onClick={handleNext} className="h-8 gap-1.5 text-xs">
            {step < total - 1 ? (
              <>
                {to.next}
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            ) : (
              to.finish
            )}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
