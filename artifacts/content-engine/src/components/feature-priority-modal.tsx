import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { X, CheckCircle2, Loader2, Send, Hash } from "lucide-react";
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

const RANK_TO_PRIORITY: Record<number, string> = { 1: "low", 2: "medium", 3: "high" };
const PRIORITY_TO_RANK: Record<string, number> = { low: 1, medium: 2, high: 3 } as const;

const KNOWN_CHANNELS = ["x", "instagram", "facebook", "vip", "newsletter"] as const;
type ChannelId = (typeof KNOWN_CHANNELS)[number];

interface FeaturePriorityContextValue {
  open: (triggeredFrom?: string) => void;
}

const FeaturePriorityContext = createContext<FeaturePriorityContextValue>({
  open: () => {},
});

export function useFeaturePriority() {
  return useContext(FeaturePriorityContext);
}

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
  const triggeredFromRef = useRef(triggeredFrom);
  triggeredFromRef.current = triggeredFrom;

  const anyRanked = FEATURE_IDS.some((id) => rankings[id] !== null);

  const isKnownChannel = triggeredFrom && KNOWN_CHANNELS.includes(triggeredFrom as ChannelId);
  const channelName = isKnownChannel
    ? (fp.channelNames as Record<string, string>)[triggeredFrom!] ?? triggeredFrom
    : undefined;
  const channelSubtitle = isKnownChannel
    ? (fp.channelSubtitles as Record<string, string>)[triggeredFrom!]
    : undefined;

  useEffect(() => {
    if (!open) return;
    setSaved(false);
    setRankings({ ...EMPTY_RANKINGS });
    setCustomText("");

    fetch("/api/feature-priorities/mine", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const r: Rankings = { ...EMPTY_RANKINGS };
        if (data.rankings && typeof data.rankings === "object") {
          for (const fid of FEATURE_IDS) {
            const val = (data.rankings as Record<string, string>)[fid];
            if (val && val in PRIORITY_TO_RANK) {
              r[fid] = PRIORITY_TO_RANK[val];
            }
          }
        } else if (data.priority1 || data.priority2 || data.priority3) {
          const p1 = data.priority1 as string | undefined;
          const p2 = data.priority2 as string | undefined;
          const p3 = data.priority3 as string | undefined;
          if (p1 && FEATURE_IDS.includes(p1 as FeatureId)) r[p1 as FeatureId] = 1;
          if (p2 && FEATURE_IDS.includes(p2 as FeatureId)) r[p2 as FeatureId] = 2;
          if (p3 && FEATURE_IDS.includes(p3 as FeatureId)) r[p3 as FeatureId] = 3;
        }
        setRankings(r);
        setCustomText(data.customText ?? "");
      })
      .catch(() => {});
  }, [open]);

  const handleSubmit = async () => {
    if (!anyRanked || saving) return;

    const p1 = FEATURE_IDS.find((id) => rankings[id] === 1);
    const p2 = FEATURE_IDS.find((id) => rankings[id] === 2);
    const p3 = FEATURE_IDS.find((id) => rankings[id] === 3);

    const rankingsMap: Record<string, string> = {};
    for (const fid of FEATURE_IDS) {
      if (rankings[fid] !== null) {
        rankingsMap[fid] = RANK_TO_PRIORITY[rankings[fid]!];
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/feature-priorities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          priority1: p1 || undefined,
          priority2: p2 || undefined,
          priority3: p3 || undefined,
          rankings: rankingsMap,
          customText: customText || undefined,
          triggeredFrom: triggeredFromRef.current,
        }),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => onClose(), 2200);
      }
    } catch {
    } finally {
      setSaving(false);
    }
  };

  const assignRank = (featureId: FeatureId, rank: number) => {
    setRankings((prev) => {
      const next = { ...prev };
      for (const fid of FEATURE_IDS) {
        if (next[fid] === rank) next[fid] = null;
      }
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

  const priorityLabels = fp.priorityLabels as Record<string, string>;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-[500px] w-full p-0 overflow-hidden bg-card border border-border/60 shadow-2xl rounded-2xl gap-0 [&>button:last-child]:hidden">
        <div className="px-6 pt-5 pb-4 border-b border-border/40 flex items-start justify-between gap-4">
          <div>
            <DialogTitle className="text-[15px] font-bold text-foreground leading-tight">
              {channelName
                ? `${fp.titleChannel} ${channelName}`
                : fp.title}
            </DialogTitle>
            <p className="text-[13px] text-muted-foreground mt-1 leading-snug">
              {channelSubtitle ?? fp.subtitle}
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
              {channelName && (
                <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-brand/5 border border-brand/15">
                  <div className="w-7 h-7 rounded-lg bg-brand/10 flex items-center justify-center shrink-0">
                    <Hash className="w-4 h-4 text-brand" />
                  </div>
                  <span className="text-[13px] font-semibold text-foreground">{channelName}</span>
                </div>
              )}

              <p className="text-[12px] text-muted-foreground leading-relaxed">
                {fp.instruction}
              </p>

              <div className="flex items-center justify-end gap-3 text-[10px] text-muted-foreground/60 uppercase tracking-wider font-medium pr-1">
                <span>{priorityLabels.low}</span>
                <span>{priorityLabels.medium}</span>
                <span>{priorityLabels.high}</span>
              </div>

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
                              title={RANK_TO_PRIORITY[rank] ? priorityLabels[RANK_TO_PRIORITY[rank]] : ""}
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

              <div className="pt-1 space-y-1.5">
                <label className="text-[12px] font-medium text-muted-foreground">
                  {fp.customLabel}
                </label>
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder={fp.customPlaceholder}
                  rows={2}
                  className="w-full resize-none rounded-lg border border-border/50 bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-brand/40 transition"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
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
                {!anyRanked && (
                  <span className="text-[11px] text-muted-foreground/50">
                    {FEATURE_IDS.filter((id) => rankings[id] !== null).length}/3
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={!anyRanked || saving}
                className={cn(
                  "w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-150",
                  anyRanked && !saving
                    ? "bg-brand text-white hover:bg-brand/90 shadow-sm"
                    : "bg-muted text-muted-foreground/40 cursor-not-allowed"
                )}
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {fp.saving}
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    {fp.submit}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
