import { useState } from "react";
import { GeneratedContentItem } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  Copy,
  CheckCircle2,
  Linkedin,
  Twitter,
  Instagram,
  Presentation,
  Facebook,
  Palette,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TYPE_CONFIG = {
  linkedin_post: {
    label: "LinkedIn",
    icon: Linkedin,
    color: "text-[#0A66C2]",
    bg: "bg-[#0A66C2]/10",
  },
  x_post: {
    label: "X Post",
    icon: Twitter,
    color: "text-foreground",
    bg: "bg-foreground/8",
  },
  instagram_caption: {
    label: "Instagram",
    icon: Instagram,
    color: "text-[#E1306C]",
    bg: "bg-[#E1306C]/10",
  },
  facebook_post: {
    label: "Facebook",
    icon: Facebook,
    color: "text-[#1877F2]",
    bg: "bg-[#1877F2]/10",
  },
  presentation_outline: {
    label: "Presentation",
    icon: Presentation,
    color: "text-violet-600",
    bg: "bg-violet-50",
  },
};

const BRIEF_LABELS: Record<string, string> = {
  Style: "Style",
  Colors: "Colors",
  Typography: "Type",
  Layout: "Layout",
  "Visual elements": "Visuals",
  Mood: "Mood",
};

const BRIEF_SEPARATOR_RE = /\n?---\n+VISUAL BRIEF:\n/;

function parseContent(raw: string): {
  text: string;
  brief: Array<{ key: string; value: string }> | null;
} {
  const parts = raw.split(BRIEF_SEPARATOR_RE);
  if (parts.length < 2) return { text: raw.trim(), brief: null };

  const text = parts[0].trim();
  const briefRaw = parts.slice(1).join("").trim();

  const brief: Array<{ key: string; value: string }> = [];
  for (const line of briefRaw.split("\n")) {
    const m = line.match(/^[•\-*]\s*(.+?):\s*(.+)$/);
    if (m) {
      const key = m[1].trim();
      const value = m[2].trim();
      if (value && value !== "[one short phrase]" && !value.startsWith("[")) {
        brief.push({ key, value });
      }
    }
  }

  return { text, brief: brief.length > 0 ? brief : null };
}

interface ResultCardProps {
  item: GeneratedContentItem;
  delay?: number;
  showLanguage?: boolean;
}

export function ResultCard({
  item,
  delay = 0,
  showLanguage = false,
}: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [briefExpanded, setBriefExpanded] = useState(true);

  const config =
    TYPE_CONFIG[item.type as keyof typeof TYPE_CONFIG] ||
    TYPE_CONFIG.linkedin_post;
  const Icon = config.icon;

  const { text, brief } = parseContent(item.content);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyBrief = () => {
    if (!brief) return;
    const lines = brief
      .map((b) => `${b.key}: ${b.value}`)
      .join("\n");
    navigator.clipboard.writeText(lines);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.4,
        delay: delay * 0.07,
        ease: [0.23, 1, 0.32, 1],
      }}
      className="group bg-card rounded-xl border border-border/50 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
    >
      {/* Card header */}
      <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between gap-3 bg-muted/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
              config.bg
            )}
          >
            <Icon className={cn("w-3.5 h-3.5", config.color)} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">
                {config.label}
              </span>
              {item.index > 1 && (
                <span className="text-[10px] text-muted-foreground bg-muted rounded px-1.5 py-0.5 font-medium">
                  Variation {item.index}
                </span>
              )}
              {showLanguage && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  {item.language === "danish" ? "🇩🇰 DK" : "🇬🇧 EN"}
                </span>
              )}
            </div>
          </div>
        </div>

        <Button
          variant={copied ? "default" : "ghost"}
          size="sm"
          onClick={handleCopy}
          className={cn(
            "h-7 gap-1.5 shrink-0 transition-all",
            copied
              ? "bg-green-600 text-white hover:bg-green-700"
              : "opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted-foreground"
          )}
        >
          {copied ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span className="text-xs">{copied ? "Copied!" : "Copy"}</span>
        </Button>
      </div>

      {/* Main content */}
      <div className="p-4 flex-1">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
          {text}
        </p>
      </div>

      {/* Visual brief */}
      {brief && (
        <div className="border-t border-border/40">
          {/* Brief toggle header */}
          <button
            type="button"
            onClick={() => setBriefExpanded((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80">
                Visual Brief
              </span>
            </div>
            <div className="flex items-center gap-2">
              {briefExpanded && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleCopyBrief(); }}
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded transition-all",
                    copiedBrief
                      ? "text-green-600"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  title="Copy brief"
                >
                  {copiedBrief ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedBrief ? "Copied" : "Copy brief"}
                </button>
              )}
              {briefExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />
              )}
            </div>
          </button>

          {/* Brief body */}
          <AnimatePresence initial={false}>
            {briefExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="px-4 py-3 grid grid-cols-2 gap-x-6 gap-y-2.5">
                  {brief.map(({ key, value }) => (
                    <div key={key} className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-0.5">
                        {BRIEF_LABELS[key] ?? key}
                      </p>
                      <p className="text-xs text-foreground/75 leading-snug">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}
