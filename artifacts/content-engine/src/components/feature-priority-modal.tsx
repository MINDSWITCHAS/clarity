import { createContext, useCallback, useContext, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { X, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const FEATURE_IDS = ["linkedin_profile", "linkedin_company", "icon_image"] as const;
type FeatureId = (typeof FEATURE_IDS)[number];
const VOTED_KEY = "clarity_fp_voted";

// ─── Context ─────────────────────────────────────────────────────────────────

interface FeaturePriorityContextValue {
  open: () => void;
}

const FeaturePriorityContext = createContext<FeaturePriorityContextValue>({
  open: () => {},
});

export function useFeaturePriority() {
  return useContext(FeaturePriorityContext);
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function FeaturePriorityProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => setIsOpen(true), []);

  return (
    <FeaturePriorityContext.Provider value={{ open }}>
      {children}
      <FeaturePriorityModal open={isOpen} onClose={() => setIsOpen(false)} />
    </FeaturePriorityContext.Provider>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────

function FeaturePriorityModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const fp = t.featurePriority;

  const alreadyVoted = typeof localStorage !== "undefined" && localStorage.getItem(VOTED_KEY) === "1";

  const [ranked, setRanked] = useState<FeatureId[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const handleClose = () => {
    if (!submitting) {
      onClose();
      setTimeout(() => {
        setRanked([]);
        setConfirmed(false);
      }, 300);
    }
  };

  const handleFeatureClick = (id: FeatureId) => {
    setRanked((prev) => {
      if (prev.includes(id)) {
        return prev.filter((f) => f !== id);
      }
      if (prev.length >= FEATURE_IDS.length) return prev;
      return [...prev, id];
    });
  };

  const getRank = (id: FeatureId): number | null => {
    const idx = ranked.indexOf(id);
    return idx === -1 ? null : idx + 1;
  };

  const allRanked = ranked.length === FEATURE_IDS.length;

  const handleSubmit = async () => {
    if (!allRanked || submitting) return;
    setSubmitting(true);
    const rankings: Record<string, number> = {};
    ranked.forEach((id, i) => { rankings[id] = i + 1; });
    try {
      await fetch("/api/feature-priorities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ rankings }),
      });
      localStorage.setItem(VOTED_KEY, "1");
      setConfirmed(true);
      setTimeout(() => handleClose(), 2800);
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-[480px] w-full p-0 overflow-hidden bg-card border border-border/60 shadow-2xl rounded-2xl gap-0 [&>button:last-child]:hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border/40 flex items-start justify-between gap-4 pr-5">
          <div>
            <DialogTitle className="text-[15px] font-bold text-foreground leading-tight">
              {fp.title}
            </DialogTitle>
            <p className="text-[13px] text-muted-foreground mt-1 leading-snug">
              {fp.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="mt-0.5 text-muted-foreground/35 hover:text-muted-foreground transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {confirmed || alreadyVoted ? (
            <div className="flex flex-col items-center justify-center gap-3 py-4 text-center">
              <CheckCircle2 className="w-9 h-9 text-brand" />
              <p className="text-[14px] font-medium text-foreground leading-snug">
                {alreadyVoted && !confirmed ? fp.alreadyVoted : fp.confirmation}
              </p>
            </div>
          ) : (
            <>
              <p className="text-[12px] text-muted-foreground leading-relaxed">
                {fp.instruction}
              </p>

              <div className="space-y-2.5">
                {FEATURE_IDS.map((id) => {
                  const rank = getRank(id);
                  const isSelected = rank !== null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleFeatureClick(id)}
                      className={cn(
                        "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border text-left transition-all duration-150",
                        isSelected
                          ? "border-brand/60 bg-brand/5 shadow-sm"
                          : "border-border/50 bg-background hover:border-brand/30 hover:bg-brand/3"
                      )}
                    >
                      <span
                        className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 transition-all duration-150",
                          isSelected
                            ? "bg-brand text-white"
                            : "bg-muted text-muted-foreground/50 border border-border"
                        )}
                      >
                        {isSelected ? rank : "—"}
                      </span>
                      <span
                        className={cn(
                          "text-[13.5px] font-medium leading-snug transition-colors",
                          isSelected ? "text-foreground" : "text-foreground/70"
                        )}
                      >
                        {fp.features[id]}
                      </span>
                      {isSelected && (
                        <span className="ml-auto text-[11px] font-semibold text-brand/70 uppercase tracking-wide shrink-0">
                          #{rank}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!allRanked || submitting}
                onClick={handleSubmit}
                className={cn(
                  "w-full mt-1 py-3 rounded-xl text-[13.5px] font-semibold transition-all duration-150",
                  allRanked && !submitting
                    ? "bg-brand text-white hover:bg-brand/90 shadow-sm"
                    : "bg-muted text-muted-foreground/40 cursor-not-allowed"
                )}
              >
                {submitting ? fp.submitting : fp.submit}
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
