import { useState } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Loader2, AlignLeft } from "lucide-react";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const STEPS = [-60, -40, -20, 0, 20, 40, 60] as const;
type Step = (typeof STEPS)[number];

// Platform optimal char ranges
const PLATFORM_OPTIMAL: Record<string, { min: number; max: number }> = {
  linkedin_post: { min: 1200, max: 2200 },
  x_post: { min: 1, max: 200 },
  instagram_caption: { min: 138, max: 500 },
  facebook_post: { min: 100, max: 500 },
};

type ZoneStatus = "optimal" | "short" | "long" | null;

function getZone(charCount: number, platform?: string): ZoneStatus {
  if (!platform) return null;
  const range = PLATFORM_OPTIMAL[platform];
  if (!range) return null;
  if (charCount < range.min) return "short";
  if (charCount > range.max) return "long";
  return "optimal";
}

function formatCount(n: number, locale: string): string {
  return n.toLocaleString(locale === "danish" ? "da-DK" : "en-US");
}

interface LengthAdjusterStrings {
  title: string;
  current: string;
  shorterLabel: string;
  longerLabel: string;
  update: string;
  updating: string;
  charCountLabel: string;
  linkedinOptimalHint: string;
  zoneOptimal: string;
  zoneTooShort: string;
  zoneTooLong: string;
}

interface LengthAdjusterProps {
  onAdjust: (percent: number) => Promise<void>;
  isAdjusting?: boolean;
  t: LengthAdjusterStrings;
  charCount?: number;
  platform?: string;
  locale?: string;
}

function stepLabel(step: Step, t: LengthAdjusterStrings): string {
  if (step === 0) return t.current;
  const n = Math.abs(step);
  return step < 0
    ? t.shorterLabel.replace("{n}", String(n))
    : t.longerLabel.replace("{n}", String(n));
}

function stepShort(step: Step, t: LengthAdjusterStrings): string {
  if (step === 0) return "~";
  return step < 0 ? `−${Math.abs(step)}%` : `+${step}%`;
}

export function LengthAdjuster({ onAdjust, isAdjusting, t, charCount, platform, locale = "danish" }: LengthAdjusterProps) {
  const [selected, setSelected] = useState<Step>(0);

  const handleUpdate = async () => {
    if (selected === 0 || isAdjusting) return;
    await onAdjust(selected);
    setSelected(0);
  };

  const feedbackText = selected !== 0 ? stepLabel(selected, t) : null;
  const zone = charCount !== undefined ? getZone(charCount, platform) : null;
  const showOptimalHint = platform === "linkedin_post";

  return (
    <div className="border-t border-border/40 bg-muted/20 px-4 py-3">
      {/* Title row */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <AlignLeft className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/60">
            {t.title}
          </span>
        </div>

        {/* Char count + zone badge */}
        {charCount !== undefined && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground/60 tabular-nums">
              {t.charCountLabel.replace("{n}", formatCount(charCount, locale))}
            </span>
            {zone && (
              <span className={cn(
                "text-[10px] font-semibold px-1.5 py-0.5 rounded-full border",
                zone === "optimal"
                  ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                  : "text-amber-700 bg-amber-50 border-amber-200"
              )}>
                {zone === "optimal" ? t.zoneOptimal : zone === "short" ? t.zoneTooShort : t.zoneTooLong}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Optimal hint for LinkedIn */}
      {showOptimalHint && charCount !== undefined && (
        <p className="text-[10px] text-muted-foreground/45 mb-2 -mt-1">
          {t.linkedinOptimalHint}
        </p>
      )}

      <div className="flex items-center gap-1.5 flex-wrap">
        {/* Segmented steps */}
        <div className="flex items-center gap-0.5 bg-background border border-border/60 rounded-lg p-0.5">
          {STEPS.map((step) => {
            const isActive = selected === step;
            const isNegative = step < 0;
            const isPositive = step > 0;
            return (
              <button
                key={step}
                type="button"
                onClick={() => setSelected(step)}
                disabled={isAdjusting}
                className={cn(
                  "text-[11px] font-semibold px-2 py-1 rounded-md transition-all duration-150 min-w-[40px] text-center",
                  isActive
                    ? step === 0
                      ? "bg-foreground/10 text-foreground"
                      : isNegative
                      ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))]"
                      : "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))]"
                    : step === 0
                    ? "text-muted-foreground/50 hover:text-foreground/60"
                    : isNegative
                    ? "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                )}
              >
                {stepShort(step, t)}
              </button>
            );
          })}
        </div>

        {/* Feedback + CTA */}
        <div className="flex items-center gap-2 ml-1">
          {feedbackText && (
            <span className="text-[11px] text-foreground/60 font-medium">
              {feedbackText}
            </span>
          )}
          <button
            type="button"
            onClick={handleUpdate}
            disabled={selected === 0 || isAdjusting}
            className={cn(
              "text-xs font-semibold px-3 py-1.5 rounded-lg transition-all duration-150 flex items-center gap-1.5",
              selected !== 0 && !isAdjusting
                ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))] hover:opacity-90"
                : "bg-muted text-muted-foreground/50 cursor-not-allowed"
            )}
          >
            {isAdjusting && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
            {isAdjusting ? t.updating : t.update}
          </button>
        </div>
      </div>
    </div>
  );
}
