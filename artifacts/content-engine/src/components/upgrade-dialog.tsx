import { Lock, Sparkles, Check, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

export type UpgradeMode = "entering-limited" | "limited" | "locked";

interface UpgradeDialogProps {
  mode: UpgradeMode;
  generationsUsed: number;
  onClose: () => void;
}

const FEATURES = [
  "Unlimited generations",
  "All content types & formats",
  "Export as .txt and .docx",
  "Full content — no restrictions",
  "Copy buttons on all sections",
];

export function UpgradeDialog({ mode, generationsUsed, onClose }: UpgradeDialogProps) {
  const isLocked = mode === "locked";
  const limitedUsed = Math.max(0, generationsUsed - 5);
  const limitedLeft = Math.max(0, 5 - limitedUsed);

  const title = isLocked
    ? "Trial complete"
    : mode === "entering-limited"
      ? "Full trial used"
      : "Limited mode active";

  const subtitle = isLocked
    ? "You've used all 10 trial generations. Upgrade to keep generating."
    : mode === "entering-limited"
      ? `You've used all 5 full generations. You have ${limitedLeft} more in limited mode — content will be restricted.`
      : `${limitedLeft} limited ${limitedLeft === 1 ? "generation" : "generations"} remaining. Upgrade for full access.`;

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
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="p-6 pb-5">
            <div className="flex items-start gap-4 mb-5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${isLocked ? "bg-red-100" : "bg-amber-100"}`}>
                {isLocked
                  ? <Lock className="w-5 h-5 text-red-600" />
                  : <Sparkles className="w-5 h-5 text-amber-600" />
                }
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">{title}</h2>
                <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">{subtitle}</p>
              </div>
            </div>

            <div className="bg-muted/40 rounded-xl p-4 mb-5">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Full access includes
              </p>
              <div className="space-y-2">
                {FEATURES.map((f) => (
                  <div key={f} className="flex items-center gap-2.5">
                    <div className="w-4 h-4 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 text-green-600" />
                    </div>
                    <span className="text-sm text-foreground/80">{f}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Button
                className="w-full gap-2 h-11 font-semibold"
                onClick={() => {
                  window.open("mailto:upgrade@contentengine.app?subject=Upgrade%20Content%20Engine", "_blank");
                }}
              >
                Upgrade — contact us
                <ArrowRight className="w-4 h-4" />
              </Button>

              {!isLocked && (
                <Button
                  variant="ghost"
                  className="w-full h-9 text-sm text-muted-foreground"
                  onClick={onClose}
                >
                  {mode === "entering-limited"
                    ? `Continue with ${limitedLeft} limited ${limitedLeft === 1 ? "use" : "uses"}`
                    : "Continue in limited mode"}
                </Button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
