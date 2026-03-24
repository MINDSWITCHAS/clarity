import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { X, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const FEATURE_IDS = ["linkedin_profile", "multi_channel", "icon_image"] as const;
type FeatureId = (typeof FEATURE_IDS)[number];
type Rankings = Record<FeatureId, number | null>;

const EMPTY_RANKINGS: Rankings = {
  linkedin_profile: null,
  multi_channel: null,
  icon_image: null,
};

// ─── Context ─────────────────────────────────────────────────────────────────

interface FeaturePriorityContextValue {
  open: (triggeredFrom?: string) => void;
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
  const [triggeredFrom, setTriggeredFrom] = useState<string | undefined>(undefined);

  const open = useCallback((from?: string) => {
    setTriggeredFrom(from);
    setIsOpen(true);
  }, []);

  return (
    <FeaturePriorityContext.Provider value={{ open }}>
      {children}
      <FeaturePriorityModal
        open={isOpen}
        onClose={() => setIsOpen(false)}
        triggeredFrom={triggeredFrom}
      />
    </FeaturePriorityContext.Provider>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────

function FeaturePriorityModal({
  open,
  onClose,
  triggeredFrom,
}: {
  open: boolean;
  onClose: () => void;
  triggeredFrom?: string;
}) {
  const { t } = useI18n();
  const fp = t.featurePriority;

  const [rankings, setRankings] = useState<Rankings>({ ...EMPTY_RANKINGS });
  const [customText, setCustomText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const customTextRef = useRef(customText);
  customTextRef.current = customText;
  const triggeredFromRef = useRef(triggeredFrom);
  triggeredFromRef.current = triggeredFrom;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const allRanked = FEATURE_IDS.every((id) => rankings[id] !== null);

  // Load existing priorities when modal opens
  useEffect(() => {
    if (!open) return;
    setLoaded(false);
    setSaved(false);
    setRankings({ ...EMPTY_RANKINGS });
    setCustomText("");

    fetch("/api/feature-priorities/mine", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && (data.priority1 || data.priority2 || data.priority3)) {
          const r: Rankings = { ...EMPTY_RANKINGS };
          if (data.priority1 && FEATURE_IDS.includes(data.priority1 as FeatureId))
            r[data.priority1 as FeatureId] = 1;
          if (data.priority2 && FEATURE_IDS.includes(data.priority2 as FeatureId))
            r[data.priority2 as FeatureId] = 2;
          if (data.priority3 && FEATURE_IDS.includes(data.priority3 as FeatureId))
            r[data.priority3 as FeatureId] = 3;
          setRankings(r);
          setCustomText(data.customText ?? "");
          setSaved(true);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [open]);

  const save = useCallback(
    async (rankingsSnapshot: Rankings, customTextSnapshot: string) => {
      const p1 = FEATURE_IDS.find((id) => rankingsSnapshot[id] === 1);
      const p2 = FEATURE_IDS.find((id) => rankingsSnapshot[id] === 2);
      const p3 = FEATURE_IDS.find((id) => rankingsSnapshot[id] === 3);
      if (!p1 || !p2 || !p3) return;

      setSaving(true);
      try {
        await fetch("/api/feature-priorities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            priority1: p1,
            priority2: p2,
            priority3: p3,
            customText: customTextSnapshot || undefined,
            triggeredFrom: triggeredFromRef.current,
          }),
        });
        setSaved(true);
        setTimeout(() => onClose(), 2200);
      } catch {
        // silent — best-effort
      } finally {
        setSaving(false);
      }
    },
    [onClose]
  );

  // Auto-save when all 3 ranked
  useEffect(() => {
    if (!loaded || saving || saved) return;
    if (!allRanked) return;
    save(rankings, customTextRef.current);
  }, [rankings, allRanked, loaded, saving, saved, save]);

  // Debounce-save custom text changes when already fully ranked
  const handleCustomTextChange = (val: string) => {
    setCustomText(val);
    if (!allRanked || saving) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSaved(false);
    }, 10);
  };

  const assignRank = (featureId: FeatureId, rank: number) => {
    setRankings((prev) => {
      const next = { ...prev };
      // Remove this rank from any other feature
      for (const fid of FEATURE_IDS) {
        if (next[fid] === rank) next[fid] = null;
      }
      // Toggle: clicking same rank on same feature clears it
      if (prev[featureId] === rank) {
        next[featureId] = null;
      } else {
        next[featureId] = rank;
      }
      return next;
    });
    setSaved(false);
  };

  const handleClose = () => {
    if (saving) return;
    onClose();
    setTimeout(() => {
      setRankings({ ...EMPTY_RANKINGS });
      setCustomText("");
      setSaved(false);
      setLoaded(false);
    }, 300);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-[500px] w-full p-0 overflow-hidden bg-card border border-border/60 shadow-2xl rounded-2xl gap-0 [&>button:last-child]:hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border/40 flex items-start justify-between gap-4">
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
          {saved && !saving ? (
            <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
              <CheckCircle2 className="w-9 h-9 text-brand" />
              <p className="text-[14px] font-medium text-foreground leading-snug">
                {fp.saved}
              </p>
            </div>
          ) : (
            <>
              <p className="text-[12px] text-muted-foreground leading-relaxed">
                {fp.instruction}
              </p>

              {/* Feature cards */}
              <div className="space-y-2.5">
                {FEATURE_IDS.map((id) => {
                  const currentRank = rankings[id];
                  return (
                    <div
                      key={id}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-150",
                        currentRank !== null
                          ? "border-brand/50 bg-brand/5"
                          : "border-border/50 bg-background"
                      )}
                    >
                      <span
                        className={cn(
                          "text-[13.5px] font-medium leading-snug flex-1 transition-colors",
                          currentRank !== null ? "text-foreground" : "text-foreground/70"
                        )}
                      >
                        {fp.features[id]}
                      </span>

                      {/* Rank buttons */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {[1, 2, 3].map((rank) => {
                          const isActive = currentRank === rank;
                          const takenByOther =
                            !isActive &&
                            FEATURE_IDS.some((fid) => fid !== id && rankings[fid] === rank);
                          return (
                            <button
                              key={rank}
                              type="button"
                              onClick={() => assignRank(id, rank)}
                              className={cn(
                                "w-8 h-8 rounded-full text-[12px] font-bold transition-all duration-150 border",
                                isActive
                                  ? "bg-brand text-white border-brand shadow-sm"
                                  : takenByOther
                                  ? "bg-muted/40 text-muted-foreground/30 border-border/30"
                                  : "bg-muted text-muted-foreground/60 border-border hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                              )}
                            >
                              {rank}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Custom text */}
              <div className="pt-1 space-y-1.5">
                <label className="text-[12px] font-medium text-muted-foreground">
                  {fp.customLabel}
                </label>
                <textarea
                  value={customText}
                  onChange={(e) => handleCustomTextChange(e.target.value)}
                  placeholder={fp.customPlaceholder}
                  rows={2}
                  className="w-full resize-none rounded-lg border border-border/50 bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-brand/40 transition"
                />
              </div>

              {/* Progress indicator */}
              <div className="flex items-center justify-between pt-0.5">
                <div className="flex gap-1">
                  {FEATURE_IDS.map((id) => (
                    <div
                      key={id}
                      className={cn(
                        "h-1 w-8 rounded-full transition-all duration-300",
                        rankings[id] !== null ? "bg-brand" : "bg-border"
                      )}
                    />
                  ))}
                </div>
                {saving && (
                  <span className="text-[11px] text-muted-foreground animate-pulse">
                    {fp.saving}
                  </span>
                )}
                {!saving && !allRanked && (
                  <span className="text-[11px] text-muted-foreground/50">
                    {FEATURE_IDS.filter((id) => rankings[id] !== null).length}/3
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
