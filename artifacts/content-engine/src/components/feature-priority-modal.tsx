import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { X, CheckCircle2, Loader2, Send, Hash, Lock } from "lucide-react";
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
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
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
    setAlreadySubmitted(false);
    setRankings({ ...EMPTY_RANKINGS });
    setCustomText("");
    setLoading(true);

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (triggeredFrom) params.set("channel", triggeredFrom);
    const url = `/api/feature-priorities/mine${params.toString() ? `?${params}` : ""}`;

    fetch(url, { credentials: "include", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((resp) => {
        if (controller.signal.aborted) return;
        if (!resp || !resp.data) {
          setLoading(false);
          return;
        }
        const data = resp.data;
        const wasSubmitted = resp.submitted === true;

        const r: Rankings = { ...EMPTY_RANKINGS };
        const LEGACY_MAP: Record<string, number> = { low: 1, medium: 2, high: 3 };
        let hydrated = false;
        if (data.rankings && typeof data.rankings === "object") {
          for (const fid of FEATURE_IDS) {
            const val = (data.rankings as Record<string, number | string>)[fid];
            let numVal: number | null = null;
            if (typeof val === "number") numVal = val;
            else if (typeof val === "string") numVal = LEGACY_MAP[val] ?? (Number(val) || null);
            if (numVal && numVal >= 1 && numVal <= 3) {
              r[fid] = numVal;
              hydrated = true;
            }
          }
        }
        if (!hydrated) {
          const p1 = data.priority1 as string | undefined;
          const p2 = data.priority2 as string | undefined;
          const p3 = data.priority3 as string | undefined;
          if (p1 && FEATURE_IDS.includes(p1 as FeatureId)) r[p1 as FeatureId] = 1;
          if (p2 && FEATURE_IDS.includes(p2 as FeatureId)) r[p2 as FeatureId] = 2;
          if (p3 && FEATURE_IDS.includes(p3 as FeatureId)) r[p3 as FeatureId] = 3;
        }
        setRankings(r);
        setCustomText(data.customText ?? "");
        setAlreadySubmitted(wasSubmitted);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") setLoading(false);
      });

    return () => controller.abort();
  }, [open, triggeredFrom]);

  const handleSubmit = async () => {
    if (!anyRanked || saving || alreadySubmitted) return;

    const p1 = FEATURE_IDS.find((id) => rankings[id] === 1);
    const p2 = FEATURE_IDS.find((id) => rankings[id] === 2);
    const p3 = FEATURE_IDS.find((id) => rankings[id] === 3);

    const rankingsMap: Record<string, number> = {};
    for (const fid of FEATURE_IDS) {
      if (rankings[fid] !== null) {
        rankingsMap[fid] = rankings[fid]!;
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
      } else if (res.status === 409) {
        setAlreadySubmitted(true);
      }
    } catch {
    } finally {
      setSaving(false);
    }
  };

  const assignRank = (featureId: FeatureId, rank: number) => {
    if (alreadySubmitted) return;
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
      setAlreadySubmitted(false);
    }, 300);
  };

  const channelFeatures = isKnownChannel
    ? (fp.channelFeatures as Record<string, Record<string, string>>)[triggeredFrom!]
    : undefined;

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
            className="mt-0.5 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : saved && !saving ? (
            <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
              <CheckCircle2 className="w-9 h-9 text-brand" />
              <p className="text-[14px] font-medium text-foreground leading-snug">
                {fp.saved}
              </p>
            </div>
          ) : (
            <>
              {alreadySubmitted && (
                <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-green-50 border border-green-200 dark:bg-green-950/30 dark:border-green-900/40">
                  <Lock className="w-4 h-4 text-green-600 dark:text-green-400 shrink-0" />
                  <span className="text-[13px] font-medium text-green-700 dark:text-green-300">
                    {fp.alreadySubmitted}
                  </span>
                </div>
              )}

              {channelName && !alreadySubmitted && (
                <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-brand/5 border border-brand/15">
                  <div className="w-7 h-7 rounded-lg bg-brand/10 flex items-center justify-center shrink-0">
                    <Hash className="w-4 h-4 text-brand" />
                  </div>
                  <span className="text-[13px] font-semibold text-foreground">{channelName}</span>
                </div>
              )}

              {!alreadySubmitted && (
                <p className="text-[12px] text-muted-foreground leading-relaxed">
                  {fp.instruction}
                </p>
              )}

              <div className="space-y-2.5">
                {FEATURE_IDS.map((id) => {
                  const currentRank = rankings[id];
                  const featureText = channelFeatures?.[id] ?? fp.features[id];
                  return (
                    <div
                      key={id}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-150",
                        currentRank !== null
                          ? "border-brand/50 bg-brand/5"
                          : "border-border/50 bg-background",
                        alreadySubmitted && "opacity-75"
                      )}
                    >
                      <span
                        className={cn(
                          "text-[13.5px] font-medium leading-snug flex-1 transition-colors",
                          currentRank !== null ? "text-foreground" : "text-foreground/70"
                        )}
                      >
                        {featureText}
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
                              disabled={alreadySubmitted}
                              className={cn(
                                "w-8 h-8 rounded-full text-[12px] font-bold transition-all duration-150 border",
                                isActive
                                  ? "bg-brand text-white border-brand shadow-sm"
                                  : takenByOther
                                  ? "bg-muted/40 text-muted-foreground/30 border-border/30"
                                  : "bg-muted text-muted-foreground/60 border-border hover:border-brand/40 hover:text-brand hover:bg-brand/5",
                                alreadySubmitted && "cursor-default hover:border-border hover:text-muted-foreground/60 hover:bg-muted"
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
                  disabled={alreadySubmitted}
                  className={cn(
                    "w-full resize-none rounded-lg border border-border/50 bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-brand/40 transition",
                    alreadySubmitted && "opacity-75 cursor-default"
                  )}
                />
              </div>

              {!alreadySubmitted && (
                <>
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
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
