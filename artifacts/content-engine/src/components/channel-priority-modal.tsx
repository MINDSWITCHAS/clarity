import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { X, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const CHANNEL_VOTED_KEY = "clarity_channel_prio_voted";

const OPTION_IDS = ["linkedin_profile", "multi_channel"] as const;
type OptionId = (typeof OPTION_IDS)[number];

interface ChannelPriorityModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChannelPriorityModal({ open, onClose }: ChannelPriorityModalProps) {
  const { t } = useI18n();
  const m = t.channelSelector.modal;

  const alreadyVoted =
    typeof localStorage !== "undefined" && localStorage.getItem(CHANNEL_VOTED_KEY) === "1";

  const [selected, setSelected] = useState<OptionId | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const handleClose = () => {
    if (!submitting) {
      onClose();
      setTimeout(() => {
        setSelected(null);
        setConfirmed(false);
      }, 300);
    }
  };

  const handleSubmit = async () => {
    if (!selected || submitting) return;
    setSubmitting(true);
    try {
      await fetch("/api/feature-priorities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          rankings: { [selected]: 1, [OPTION_IDS.find((id) => id !== selected)!]: 2 },
        }),
      });
    } catch {
      // ignore — feedback is best-effort
    }
    localStorage.setItem(CHANNEL_VOTED_KEY, "1");
    setConfirmed(true);
    setTimeout(() => handleClose(), 2800);
    setSubmitting(false);
  };

  const options: { id: OptionId; label: string }[] = [
    { id: "linkedin_profile", label: m.option1 },
    { id: "multi_channel", label: m.option2 },
  ];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-[460px] w-full p-0 overflow-hidden bg-card border border-border/60 shadow-2xl rounded-2xl gap-0 [&>button:last-child]:hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border/40 flex items-start justify-between gap-4">
          <div>
            <DialogTitle className="text-[15px] font-bold text-foreground leading-tight">
              {m.title}
            </DialogTitle>
            <p className="text-[13px] text-muted-foreground mt-1 leading-snug">
              {m.subtitle}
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

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {confirmed || alreadyVoted ? (
            <div className="flex flex-col items-center justify-center gap-3 py-4 text-center">
              <CheckCircle2 className="w-9 h-9 text-brand" />
              <p className="text-[14px] font-medium text-foreground leading-snug">
                {alreadyVoted && !confirmed ? m.alreadyVoted : m.confirmation}
              </p>
            </div>
          ) : (
            <>
              <p className="text-[13px] font-semibold text-foreground/80">{m.section}</p>

              <div className="space-y-2.5">
                {options.map(({ id, label }) => {
                  const isSelected = selected === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelected(id)}
                      className={cn(
                        "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border text-left transition-all duration-150",
                        isSelected
                          ? "border-brand/60 bg-brand/5 shadow-sm"
                          : "border-border/50 bg-background hover:border-brand/30 hover:bg-brand/[0.03]"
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
                        {isSelected ? "1" : "—"}
                      </span>
                      <span
                        className={cn(
                          "text-[13.5px] font-medium leading-snug transition-colors",
                          isSelected ? "text-foreground" : "text-foreground/70"
                        )}
                      >
                        {label}
                      </span>
                      {isSelected && (
                        <span className="ml-auto text-[11px] font-semibold text-brand/70 uppercase tracking-wide shrink-0">
                          #1
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!selected || submitting}
                onClick={handleSubmit}
                className={cn(
                  "w-full mt-1 py-3 rounded-xl text-[13.5px] font-semibold transition-all duration-150",
                  selected && !submitting
                    ? "bg-brand text-white hover:bg-brand/90 shadow-sm"
                    : "bg-muted text-muted-foreground/40 cursor-not-allowed"
                )}
              >
                {submitting ? m.submitting : m.submit}
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
