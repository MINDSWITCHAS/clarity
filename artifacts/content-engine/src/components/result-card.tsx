import { useState, useEffect, useMemo, createContext, useContext } from "react";
import { GeneratedContentItem } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { useFeaturePriority } from "@/components/feature-priority-modal";
import { LengthAdjuster } from "./length-adjuster";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Copy,
  CheckCircle2,
  Linkedin,
  Twitter,
  Presentation,
  Facebook,
  Palette,
  ChevronDown,
  ChevronUp,
  Package2,
  Zap,
  Layers,
  User,
  Briefcase,
  Tag,
  FileText,
  MessageSquare,
  Camera,
  GraduationCap,
  Sparkles,
  Mail,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const RestrictedCtx = createContext(false);
const useRestricted = () => useContext(RestrictedCtx);

const UpgradeCtx = createContext<(() => void) | undefined>(undefined);
const useUpgrade = () => useContext(UpgradeCtx);

type RcStrings = {
  copy: string; copied: string; copyAll: string; copiedAll: string;
  copyBrief: string; visualBrief: string; hookOptions: string; hookRecommended: string;
  linkedInAngles: string; anglesSubtitle: string; angleDescriptions: readonly string[];
  restrictedMessage: string; upgrade: string; variation: string;
  shortVersion: string; presentation: string; contentPack: string; contentPackSubtitle: string;
  briefLabels: Record<string, string>;
  postTypeLabels: Record<string, string>;
};
const RcI18nCtx = createContext<RcStrings>({
  copy: "Copy", copied: "Copied", copyAll: "Copy all", copiedAll: "Copied!",
  copyBrief: "Copy brief", visualBrief: "Visual brief", hookOptions: "Openings", hookRecommended: "Tends to work for you",
  linkedInAngles: "3 LinkedIn Angles", anglesSubtitle: "Post · Short version · Slides · Visual brief",
  angleDescriptions: ["Insight-based", "Contrarian", "Practical"],
  restrictedMessage: "Upgrade to see all content and enable copy", upgrade: "Upgrade", variation: "Variation",
  shortVersion: "Short version", presentation: "Presentation", contentPack: "Content Pack", contentPackSubtitle: "Carousel · Post text · Short text · Visual look",
  briefLabels: { Style: "Style", Colors: "Colors", Typography: "Type", Layout: "Layout", "Visual elements": "Visuals", Mood: "Mood" },
  postTypeLabels: { Personal: "Personal", "Professional insight": "Professional insight", Sales: "Sales", Case: "Case", Opinion: "Opinion", "Behind the scenes": "Behind the scenes", Educational: "Educational", "Offer / campaign": "Offer / campaign", Personlig: "Personal", "Faglig indsigt": "Professional insight", Salg: "Sales", Holdning: "Opinion", "Bag kulisserne": "Behind the scenes", Uddannende: "Educational", "Tilbud / kampagne": "Offer / campaign" },
});
const useRcI18n = () => useContext(RcI18nCtx);

function RestrictedOverlay() {
  const rc = useRcI18n();
  const onUpgrade = useUpgrade();
  return (
    <div className="border-t border-upgrade-border/50 bg-upgrade-muted/60 px-4 py-2.5 flex items-center justify-between gap-3">
      <p className="text-[11px] text-upgrade font-medium">
        {rc.restrictedMessage}
      </p>
      <button
        type="button"
        onClick={() => onUpgrade?.()}
        className="text-[11px] font-semibold text-upgrade hover:text-upgrade/80 flex items-center gap-1 shrink-0 transition-colors"
      >
        {rc.upgrade} <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
}

const TYPE_CONFIG = {
  linkedin_post: { label: "LinkedIn", icon: Linkedin, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  x_post: { label: "X Post", icon: Twitter, color: "text-foreground", bg: "bg-foreground/8" },
  facebook_post: { label: "Facebook", icon: Facebook, color: "text-[#1877F2]", bg: "bg-[#1877F2]/10" },
  presentation_outline: { label: "Presentation", icon: Presentation, color: "text-violet-400", bg: "bg-violet-500/10" },
  content_pack: { label: "Content Pack", icon: Package2, color: "text-primary", bg: "bg-primary/10" },
  linkedin_angles: { label: "3 Angles", icon: Layers, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  newsletter_post: { label: "Newsletter", icon: Mail, color: "text-emerald-600", bg: "bg-emerald-500/10" },
};

const BRIEF_SEPARATOR_RE = /\n?---\n+(?:VISUAL BRIEF|VISUEL BRIEF):\n/;
const HOOKS_BLOCK_RE = /^HOOKS:\n([\s\S]*?)\n---\n/;

type TypedHook = { type: string; text: string };

const POST_TYPE_ICONS: Record<string, React.ElementType> = {
  Personal: User,
  "Professional insight": Briefcase,
  Sales: Tag,
  Case: FileText,
  Opinion: MessageSquare,
  "Behind the scenes": Camera,
  Educational: GraduationCap,
  "Offer / campaign": Tag,
  Personlig: User,
  "Faglig indsigt": Briefcase,
  Salg: Tag,
  Holdning: MessageSquare,
  "Bag kulisserne": Camera,
  Uddannende: GraduationCap,
  "Tilbud / kampagne": Tag,
};

function parseTypedHooks(block: string): TypedHook[] | null {
  const hooks: TypedHook[] = [];
  const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
  let currentType = "";
  for (const line of lines) {
    const typeMatch = line.match(/^\[(.+)\]$/);
    if (typeMatch) {
      currentType = typeMatch[1].trim();
    } else {
      const text = line.replace(/^[•\-*]\s*/, "").trim();
      if (text && currentType) {
        hooks.push({ type: currentType, text });
        currentType = "";
      }
    }
  }
  if (hooks.length > 0) return hooks;
  // Legacy fallback: plain bullet list
  const plain = lines
    .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);
  if (plain.length > 0) return plain.map((text) => ({ type: "", text }));
  return null;
}

function parseContent(raw: string): {
  text: string;
  hooks: TypedHook[] | null;
  brief: Array<{ key: string; value: string }> | null;
} {
  let hooks: TypedHook[] | null = null;
  let rest = raw;

  const hooksMatch = raw.match(HOOKS_BLOCK_RE);
  if (hooksMatch) {
    hooks = parseTypedHooks(hooksMatch[1]);
    rest = raw.slice(hooksMatch[0].length).trim();
  }

  const parts = rest.split(BRIEF_SEPARATOR_RE);
  if (parts.length < 2) return { text: rest.trim(), hooks, brief: null };
  const text = parts[0].trim();
  const briefRaw = parts.slice(1).join("").trim();
  const brief: Array<{ key: string; value: string }> = [];
  for (const line of briefRaw.split("\n")) {
    const m = line.match(/^[•\-*]\s*(.+?):\s*(.+)$/);
    if (m) {
      const key = m[1].trim();
      const value = m[2].trim();
      if (value && !value.startsWith("[")) brief.push({ key, value });
    }
  }
  return { text, hooks, brief: brief.length > 0 ? brief : null };
}

// ─── Content Pack parser ───────────────────────────────────────────────────────

interface PackSection {
  id: string;
  header: string;
  raw: string;
}

function parseContentPack(raw: string): PackSection[] {
  // Split on the --- separators
  const chunks = raw.split(/\n\n---\n\n/);
  return chunks
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const firstNewline = chunk.indexOf("\n");
      if (firstNewline === -1) return { id: chunk.toLowerCase().replace(/\s+/g, "_"), header: chunk, raw: "" };
      const header = chunk.slice(0, firstNewline).replace(/:$/, "").trim();
      const content = chunk.slice(firstNewline + 1).trim();
      return { id: header.toLowerCase().replace(/[\s()]/g, "_"), header, raw: content };
    });
}

function parseVisualBriefLines(raw: string): Array<{ key: string; value: string }> {
  const lines: Array<{ key: string; value: string }> = [];
  for (const line of raw.split("\n")) {
    const m = line.match(/^[•\-*]\s*(.+?):\s*(.+)$/);
    if (m) {
      const key = m[1].trim();
      const value = m[2].trim();
      if (value && !value.startsWith("[")) lines.push({ key, value });
    }
  }
  return lines;
}

// ─── Copy hook ─────────────────────────────────────────────────────────────────

function useCopy(text: string, delay = 2000) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), delay);
  };
  return { copied, copy };
}

// ─── CopyButton ────────────────────────────────────────────────────────────────

function CopyButton({ text, labelKey, size = "sm", className }: { text: string; labelKey?: "copy" | "copyBrief"; size?: "sm" | "xs"; className?: string }) {
  const isRestricted = useRestricted();
  const rc = useRcI18n();
  const { copied, copy } = useCopy(text);
  if (isRestricted) return null;
  const label = labelKey ? rc[labelKey] : rc.copy;
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "flex items-center gap-1 font-medium transition-all rounded",
        size === "xs"
          ? "text-[10px] px-1.5 py-0.5"
          : "text-xs px-2 py-1",
        copied
          ? "text-success"
          : "text-muted-foreground hover:text-foreground",
        className
      )}
    >
      {copied ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
      {copied ? rc.copied : label}
    </button>
  );
}

function HookRow({
  hook,
  index,
  selected,
  isRecommended,
  onSelect,
}: {
  hook: TypedHook;
  index: number;
  selected: boolean;
  isRecommended?: boolean;
  onSelect: () => void;
}) {
  const isRestricted = useRestricted();
  const rc = useRcI18n();
  const { copied, copy } = useCopy(hook.text);
  const TypeIcon = hook.type ? (POST_TYPE_ICONS[hook.type] ?? FileText) : null;

  const handleClick = () => {
    if (isRestricted) return;
    onSelect();
    copy();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isRestricted}
      className={cn(
        "w-full flex flex-col gap-1.5 px-3 py-2.5 rounded-lg text-left transition-all group/hook",
        selected && !copied
          ? "bg-primary/5 border border-primary/25 ring-1 ring-primary/15"
          : copied
          ? "bg-success-muted border border-success-border/60"
          : isRecommended
          ? "bg-emerald-50/40 border border-emerald-200/60 hover:bg-emerald-50/70 hover:border-emerald-300/70"
          : "bg-card/60 border border-border/60 hover:bg-upgrade-muted/30 hover:border-upgrade-border/50 active:scale-[0.99]",
        isRestricted && "cursor-default opacity-60"
      )}
    >
      {/* Type label row with optional recommendation tag */}
      <div className="flex items-center justify-between gap-1">
        {TypeIcon && hook.type ? (
          <div className={cn(
            "flex items-center gap-1 transition-colors",
            selected ? "text-primary/70" : copied ? "text-success" : isRecommended ? "text-emerald-600/80" : "text-muted-foreground/50 group-hover/hook:text-muted-foreground/70"
          )}>
            <TypeIcon className="w-3 h-3 shrink-0" />
            <span className="text-[10px] font-semibold uppercase tracking-wide leading-none">
              {rc.postTypeLabels[hook.type] ?? hook.type}
            </span>
          </div>
        ) : <div />}
        {isRecommended && !selected && !copied && (
          <span className="flex items-center gap-0.5 text-[9px] font-semibold text-emerald-600 uppercase tracking-wide shrink-0">
            <Sparkles className="w-2.5 h-2.5 shrink-0" />
            {rc.hookRecommended}
          </span>
        )}
      </div>
      <div className="flex items-start gap-3">
        <span className={cn(
          "mt-0.5 shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center transition-all",
          selected && !copied
            ? "bg-primary border-primary"
            : copied
            ? "bg-success border-success"
            : "border-muted-foreground/30 bg-card group-hover/hook:border-upgrade/60"
        )}>
          {selected && !copied
            ? <CheckCircle2 className="w-2.5 h-2.5 text-white" />
            : copied
            ? <CheckCircle2 className="w-2.5 h-2.5 text-white" />
            : <Copy className="w-2.5 h-2.5 text-muted-foreground/40 opacity-0 group-hover/hook:opacity-100 transition-opacity" />
          }
        </span>
        <p className={cn(
          "flex-1 text-sm leading-snug transition-colors",
          selected && !copied
            ? "text-foreground font-medium"
            : copied
            ? "text-success"
            : "text-foreground/80 group-hover/hook:text-foreground"
        )}>
          {hook.text}
        </p>
        <span className={cn(
          "text-[10px] font-semibold shrink-0 mt-0.5 transition-colors tabular-nums",
          copied ? "text-success" : "text-muted-foreground/40"
        )}>
          {copied ? rc.copied.toLowerCase() : index + 1}
        </span>
      </div>
    </button>
  );
}

// ─── VisualBriefPanel ──────────────────────────────────────────────────────────

function VisualBriefPanel({ raw }: { raw: string }) {
  const [open, setOpen] = useState(true);
  const rc = useRcI18n();
  const lines = parseVisualBriefLines(raw);
  if (lines.length === 0) return null;
  const briefText = lines.map((b) => `${b.key}: ${b.value}`).join("\n");

  return (
    <div className="border-t border-border/40">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Palette className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80">
            {rc.visualBrief}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <span onClick={(e) => e.stopPropagation()}>
              <CopyButton text={briefText} labelKey="copyBrief" size="xs" />
            </span>
          )}
          {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5">
              {lines.map(({ key, value }) => (
                <div key={key} className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-0.5">
                    {rc.briefLabels[key] ?? key}
                  </p>
                  <p className="text-xs text-foreground/75 leading-snug">{value}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Multi-Angle (LinkedIn Angles) ────────────────────────────────────────────

interface LinkedInAnglesData {
  angles: Array<{ header: string; text: string }>;
  shortVersion: string | null;
  presentation: string[];
  brief: Array<{ key: string; value: string }> | null;
}

function parseLinkedInAngles(raw: string): LinkedInAnglesData {
  const chunks = raw.split(/\n\n---\n\n|\n---\n/);
  const angles: Array<{ header: string; text: string }> = [];
  let shortVersion: string | null = null;
  let presentation: string[] = [];
  let brief: Array<{ key: string; value: string }> | null = null;

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const firstNewline = trimmed.indexOf("\n");
    const headerRaw = (firstNewline === -1 ? trimmed : trimmed.slice(0, firstNewline))
      .replace(/:$/, "")
      .trim();
    const content = firstNewline === -1 ? "" : trimmed.slice(firstNewline + 1).trim();

    if (/^(ANGLE|VINKEL)\s*\d+/i.test(headerRaw)) {
      angles.push({ header: headerRaw, text: content });
    } else if (/^(SHORT VERSION|KORT VERSION)/i.test(headerRaw)) {
      shortVersion = content;
    } else if (/^(PRESENTATION|PRÆSENTATION)/i.test(headerRaw)) {
      presentation = content
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
    } else if (/^(VISUAL BRIEF|VISUEL BRIEF)/i.test(headerRaw)) {
      brief = parseVisualBriefLines(content);
    }
  }

  return { angles, shortVersion, presentation, brief: brief && brief.length > 0 ? brief : null };
}

const ANGLE_TAB_COLORS = [
  { badge: "bg-[#0A66C2]/10 text-[#0A66C2]", active: "border-[#0A66C2] text-[#0A66C2]" },
  { badge: "bg-orange-100 text-orange-700", active: "border-orange-500 text-orange-700" },
  { badge: "bg-emerald-100 text-emerald-700", active: "border-emerald-500 text-emerald-700" },
];

// ANGLE_DESCRIPTIONS now comes from i18n (rc.angleDescriptions)

function AccordionSection({
  icon: Icon,
  iconColor,
  iconBg,
  label,
  sublabel,
  children,
  copyText,
  defaultOpen = true,
}: {
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  label: string;
  sublabel?: string;
  children: React.ReactNode;
  copyText: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const rc = useRcI18n();
  const { copied, copy } = useCopy(copyText);

  return (
    <div className="border-t border-border/40">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-muted/30 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <div className={cn("w-5 h-5 rounded flex items-center justify-center shrink-0", iconBg)}>
            <Icon className={cn("w-3 h-3", iconColor)} />
          </div>
          <div className="text-left">
            <span className="text-xs font-semibold text-foreground/80">{label}</span>
            {sublabel && <span className="text-[10px] text-muted-foreground ml-2">{sublabel}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <span onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={copy}
                className={cn(
                  "flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded transition-all",
                  copied ? "text-green-600" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {copied ? <CheckCircle2 className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? rc.copied : rc.copy}
              </button>
            </span>
          )}
          {open
            ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" />
            : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PresentationLines({ lines }: { lines: string[] }) {
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => (
        <div key={i} className="flex items-start gap-2 group/slide">
          <span className="text-[10px] font-bold text-muted-foreground/40 mt-0.5 shrink-0 w-5 text-right">{i + 1}</span>
          <p className="flex-1 text-sm text-foreground/80 leading-snug">{line}</p>
          <CopyButton text={line} size="xs" className="opacity-0 group-hover/slide:opacity-100 shrink-0" />
        </div>
      ))}
    </div>
  );
}

function MultiAngleCard({ item, delay = 0, showLanguage = false, onAdjust, isAdjusting, onDanishify, isDanishifying, canUndo, onUndo }: ResultCardProps) {
  const isRestricted = useRestricted();
  const rc = useRcI18n();
  const { t, locale } = useI18n();
  const { angles, shortVersion, presentation, brief } = parseLinkedInAngles(item.content);
  const [activeTab, setActiveTab] = useState(0);
  const { copied: copiedAll, copy: copyAll } = useCopy(item.content);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: delay * 0.07, ease: [0.23, 1, 0.32, 1] }}
      className="bg-card rounded-2xl border border-[#0A66C2]/20 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
    >
      {/* Card header */}
      <div className="px-4 py-3.5 border-b border-border/30 bg-[#0A66C2]/[0.03] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#0A66C2]/10 flex items-center justify-center shrink-0">
            <Layers className="w-3.5 h-3.5 text-[#0A66C2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{rc.linkedInAngles}</span>
              {showLanguage && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  {item.language === "danish" ? "🇩🇰 DK" : "🇬🇧 EN"}
                </span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">{rc.anglesSubtitle}</p>
          </div>
        </div>
        {!isRestricted && (
          <Button
            variant={copiedAll ? "default" : "outline"}
            size="sm"
            onClick={copyAll}
            className={cn(
              "h-7 gap-1.5 shrink-0 text-xs transition-all",
              copiedAll ? "bg-green-600 text-white hover:bg-green-700 border-transparent" : ""
            )}
          >
            {copiedAll ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedAll ? rc.copiedAll : rc.copyAll}
          </Button>
        )}
      </div>

      {/* Angle tabs */}
      {angles.length > 0 && (
        <>
          <div className="border-b border-border/40 bg-muted/20 px-4 pt-2.5 pb-0 flex gap-1">
            {angles.map((_, i) => {
              const colors = ANGLE_TAB_COLORS[i] ?? ANGLE_TAB_COLORS[0];
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveTab(i)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-t-md border-b-2 transition-all",
                    activeTab === i ? colors.active : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold mr-1.5", colors.badge)}>
                    {i + 1}
                  </span>
                  {rc.angleDescriptions[i] ?? `Angle ${i + 1}`}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="relative group/angle p-4"
            >
              <p className={cn("whitespace-pre-wrap text-sm leading-relaxed text-foreground/80 pr-12", isRestricted && "blur-sm select-none")}>
                {angles[activeTab]?.text}
              </p>
              {isRestricted && (
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-card/30 to-card/70 pointer-events-none" />
              )}
              {!isRestricted && (
                <div className="absolute top-3 right-3 opacity-0 group-hover/angle:opacity-100 transition-opacity">
                  <CopyButton text={angles[activeTab]?.text ?? ""} size="sm" />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </>
      )}

      {/* Short version */}
      {shortVersion && (
        <AccordionSection
          icon={Twitter}
          iconColor="text-foreground"
          iconBg="bg-foreground/8"
          label={rc.shortVersion}
          sublabel="X"
          copyText={shortVersion}
        >
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">{shortVersion}</p>
        </AccordionSection>
      )}

      {/* Presentation */}
      {presentation.length > 0 && (
        <AccordionSection
          icon={Presentation}
          iconColor="text-violet-600"
          iconBg="bg-violet-50"
          label={rc.presentation}
          sublabel={`${presentation.length} slides`}
          copyText={presentation.join("\n")}
        >
          <PresentationLines lines={presentation} />
        </AccordionSection>
      )}

      {isRestricted && <RestrictedOverlay />}

      {/* Visual brief */}
      {brief && brief.length > 0 && (
        <VisualBriefPanel raw={brief.map((b) => `• ${b.key}: ${b.value}`).join("\n")} />
      )}

      {canUndo && onUndo && !isDanishifying && !isAdjusting && (
        <UndoBar onUndo={onUndo} />
      )}

      {onDanishify && (
        <DanishifyFooter
          currentContent={item.content}
          onDanishify={onDanishify}
          isDanishifying={isDanishifying}
        />
      )}

      {onAdjust && (
        <LengthAdjuster
          onAdjust={onAdjust}
          isAdjusting={isAdjusting}
          t={t.lengthAdjuster}
          charCount={angles[activeTab]?.text.length}
          platform={item.type}
          locale={locale}
        />
      )}
    </motion.div>
  );
}

// ─── ContentPackCard ──────────────────────────────────────────────────────────

const PACK_SECTION_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  "CANVA CAROUSEL": { icon: Presentation, color: "text-violet-600", bg: "bg-violet-50" },
  "CANVA POST TEXT": { icon: Linkedin, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  "CANVA SHORT TEXT": { icon: Twitter, color: "text-foreground", bg: "bg-foreground/8" },
  "HOOKS": { icon: Zap, color: "text-amber-600", bg: "bg-amber-50" },
  "MAIN POST (LinkedIn)": { icon: Linkedin, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  "SHORT POSTS": { icon: Twitter, color: "text-foreground", bg: "bg-foreground/8" },
  "PRESENTATION": { icon: Presentation, color: "text-violet-600", bg: "bg-violet-50" },
  "CANVA KARRUSEL": { icon: Presentation, color: "text-violet-600", bg: "bg-violet-50" },
  "CANVA INDLÆGSTEKST": { icon: Linkedin, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  "CANVA KORT TEKST": { icon: Twitter, color: "text-foreground", bg: "bg-foreground/8" },
  "PRÆSENTATION": { icon: Presentation, color: "text-violet-600", bg: "bg-violet-50" },
  "VISUEL BRIEF": { icon: Palette, color: "text-muted-foreground", bg: "bg-muted" },
};

function CarouselLines({ raw }: { raw: string }) {
  const lines = raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2">
      {lines.map((line, i) => {
        const text = line.replace(/^(Slide|Dias)\s*\d+[:.]\s*/i, "").trim();
        if (!text) return null;
        return (
          <div key={i} className="flex items-start gap-2 group/slide">
            <span className="text-[10px] font-bold text-violet-400/70 mt-0.5 shrink-0 w-5 text-right tabular-nums">{i + 1}</span>
            <p className="flex-1 text-sm text-foreground/80 leading-snug font-medium">{text}</p>
            <CopyButton text={text} size="xs" className="opacity-0 group-hover/slide:opacity-100 shrink-0" />
          </div>
        );
      })}
    </div>
  );
}

const VISUAL_SECTION_HEADERS = new Set(["VISUAL BRIEF", "VISUEL BRIEF", "VISUAL STYLE (for Canva)", "VISUEL STIL (til Canva)"]);
const CAROUSEL_SECTION_HEADERS = new Set(["CANVA CAROUSEL", "CANVA KARRUSEL", "PRESENTATION", "PRÆSENTATION"]);

function PackSectionPanel({ section, defaultOpen = true }: { section: PackSection; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const cfg = PACK_SECTION_CONFIG[section.header] ?? { icon: Package2, color: "text-primary", bg: "bg-primary/10" };
  const Icon = cfg.icon;

  if (VISUAL_SECTION_HEADERS.has(section.header)) {
    return <VisualBriefPanel raw={section.raw} />;
  }

  const isCarousel = CAROUSEL_SECTION_HEADERS.has(section.header);
  const slideCount = isCarousel
    ? section.raw.split("\n").map((l) => l.trim()).filter(Boolean).length
    : 0;

  const displayLabel = section.header === "CANVA CAROUSEL" || section.header === "CANVA KARRUSEL"
    ? (section.header === "CANVA KARRUSEL" ? "Canva Karrusel" : "Canva Carousel")
    : section.header === "CANVA POST TEXT" || section.header === "CANVA INDLÆGSTEKST"
    ? (section.header === "CANVA INDLÆGSTEKST" ? "Canva Indlægstekst" : "Canva Post Text")
    : section.header === "CANVA SHORT TEXT" || section.header === "CANVA KORT TEKST"
    ? (section.header === "CANVA KORT TEKST" ? "Canva Kort Tekst" : "Canva Short Text")
    : section.header;

  return (
    <div className="border-t border-border/40 first:border-t-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className={cn("w-5 h-5 rounded flex items-center justify-center shrink-0", cfg.bg)}>
            <Icon className={cn("w-3 h-3", cfg.color)} />
          </div>
          <div className="text-left">
            <span className="text-xs font-semibold text-foreground/80">{displayLabel}</span>
            {isCarousel && slideCount > 0 && (
              <span className="text-[10px] text-muted-foreground ml-2">{slideCount} slides</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <span onClick={(e) => e.stopPropagation()}>
              <CopyButton text={section.raw} size="xs" />
            </span>
          )}
          {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {section.header === "HOOKS" ? (
                <HooksSection raw={section.raw} />
              ) : section.header === "SHORT POSTS" ? (
                <ShortPostsSection raw={section.raw} />
              ) : isCarousel ? (
                <CarouselLines raw={section.raw} />
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
                  {section.raw}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HooksSection({ raw }: { raw: string }) {
  const hooks = raw
    .split("\n")
    .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);

  return (
    <div className="space-y-2">
      {hooks.map((hook, i) => (
        <div key={i} className="flex items-start gap-2 group/hook">
          <span className="text-muted-foreground/40 text-xs font-bold mt-0.5 shrink-0 w-4">{i + 1}</span>
          <p className="flex-1 text-sm text-foreground/80 leading-snug">{hook}</p>
          <CopyButton text={hook} size="xs" className="opacity-0 group-hover/hook:opacity-100 shrink-0" />
        </div>
      ))}
    </div>
  );
}

function ShortPostsSection({ raw }: { raw: string }) {
  const xText = raw.trim();

  return (
    <div className="space-y-4">
      {xText && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              <Twitter className="w-3 h-3 text-foreground/50" />
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">X / Twitter</span>
            </div>
            <CopyButton text={xText} size="xs" />
          </div>
          <p className="text-sm text-foreground/80 leading-snug bg-muted/30 rounded-lg px-3 py-2">
            {xText}
          </p>
        </div>
      )}
    </div>
  );
}

function UndoBar({ onUndo }: { onUndo: () => void }) {
  const { t } = useI18n();
  return (
    <div className="border-t border-border/40 bg-amber-50/40 dark:bg-amber-950/20 px-4 py-2 flex items-center justify-between gap-3">
      <span className="text-[11px] text-muted-foreground/80 truncate">{t.resultCard.undoHint}</span>
      <button
        type="button"
        onClick={onUndo}
        className="text-xs font-semibold text-foreground/80 hover:text-foreground underline underline-offset-2 shrink-0"
      >
        {t.resultCard.undo}
      </button>
    </div>
  );
}

function DanishifyFooter({ currentContent, onDanishify, isDanishifying }: { currentContent: string; onDanishify: (currentContent: string) => Promise<void>; isDanishifying?: boolean }) {
  const isRestricted = useRestricted();
  const { t } = useI18n();
  if (isRestricted) return null;
  return (
    <div className="border-t border-border/40 bg-muted/10 px-4 py-2.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="w-3.5 h-3.5 text-[hsl(var(--brand))] shrink-0" />
        <span className="text-[11px] text-muted-foreground/80 truncate">
          {t.resultCard.danishifyHint}
        </span>
      </div>
      <button
        type="button"
        onClick={() => onDanishify(currentContent)}
        disabled={isDanishifying}
        className={cn(
          "text-xs font-semibold px-3 py-1.5 rounded-lg transition-all duration-150 flex items-center gap-1.5 shrink-0",
          !isDanishifying
            ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))] hover:opacity-90"
            : "bg-muted text-muted-foreground/50 cursor-not-allowed"
        )}
      >
        {isDanishifying && <Sparkles className="w-3 h-3 animate-pulse shrink-0" />}
        {isDanishifying ? t.resultCard.danishifying : t.resultCard.danishify}
      </button>
    </div>
  );
}

function ContentPackCard({ item, delay = 0, showLanguage = false, onAdjust, isAdjusting, onDanishify, isDanishifying, canUndo, onUndo }: ResultCardProps) {
  const isRestricted = useRestricted();
  const rc = useRcI18n();
  const { t, locale } = useI18n();
  const sections = parseContentPack(item.content);
  const { copied: copiedAll, copy: copyAll } = useCopy(item.content);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: delay * 0.07, ease: [0.23, 1, 0.32, 1] }}
      className="bg-card rounded-2xl border border-primary/20 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
    >
      {/* Pack header */}
      <div className="px-4 py-3.5 border-b border-border/30 bg-primary/[0.03] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Package2 className="w-3.5 h-3.5 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{rc.contentPack}</span>
              {item.index > 1 && (
                <span className="text-[10px] text-muted-foreground bg-muted rounded px-1.5 py-0.5 font-medium">
                  {rc.variation} {item.index}
                </span>
              )}
              {showLanguage && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  {item.language === "danish" ? "🇩🇰 DK" : "🇬🇧 EN"}
                </span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {rc.contentPackSubtitle}
            </p>
          </div>
        </div>

        {!isRestricted && (
          <Button
            variant={copiedAll ? "default" : "outline"}
            size="sm"
            onClick={copyAll}
            className={cn(
              "h-7 gap-1.5 shrink-0 text-xs transition-all",
              copiedAll ? "bg-green-600 text-white hover:bg-green-700 border-transparent" : ""
            )}
          >
            {copiedAll ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedAll ? rc.copiedAll : rc.copyAll}
          </Button>
        )}
      </div>

      {isRestricted && <RestrictedOverlay />}

      {/* Sections */}
      <div className="divide-y divide-border/30">
        {sections.map((section, i) =>
          section.header === "VISUAL BRIEF" ? (
            <VisualBriefPanel key={section.id} raw={section.raw} />
          ) : (
            <PackSectionPanel key={section.id} section={section} defaultOpen={i === 0} />
          )
        )}
      </div>

      {canUndo && onUndo && !isDanishifying && !isAdjusting && (
        <UndoBar onUndo={onUndo} />
      )}

      {onDanishify && (
        <DanishifyFooter
          currentContent={item.content}
          onDanishify={onDanishify}
          isDanishifying={isDanishifying}
        />
      )}

      {onAdjust && (
        <LengthAdjuster
          onAdjust={onAdjust}
          isAdjusting={isAdjusting}
          t={t.lengthAdjuster}
          charCount={item.content.length}
          platform={item.type}
          locale={locale}
        />
      )}
    </motion.div>
  );
}

// ─── ResultCard props ─────────────────────────────────────────────────────────

export interface ResultCardProps {
  item: GeneratedContentItem;
  delay?: number;
  showLanguage?: boolean;
  onAdjust?: (percent: number) => Promise<void>;
  isAdjusting?: boolean;
  onDanishify?: (currentContent: string) => Promise<void>;
  canUndo?: boolean;
  onUndo?: () => void;
  isDanishifying?: boolean;
  postTypeScores?: Record<string, number>;
  onUpgrade?: () => void;
  constrainHeight?: boolean;

  persistedHook?: string | null;
  onHookSelect?: (hookText: string, hookType: string) => void;
}

// ─── StandardResultCard ───────────────────────────────────────────────────────

function StandardResultCard({ item, delay = 0, showLanguage = false, onAdjust, isAdjusting, onDanishify, isDanishifying, canUndo, onUndo, postTypeScores, constrainHeight = false, persistedHook, onHookSelect }: ResultCardProps) {
  const isRestricted = useRestricted();
  const rc = useRcI18n();
  const { t, locale } = useI18n();
  const [copied, setCopied] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [briefExpanded, setBriefExpanded] = useState(true);

  const { open: openFeaturePriority } = useFeaturePriority();
  const config = TYPE_CONFIG[item.type as keyof typeof TYPE_CONFIG] || TYPE_CONFIG.linkedin_post;
  const Icon = config.icon;
  const { text, hooks, brief } = parseContent(item.content);

  // Sort hooks by post type performance score (descending); stable order preserved for ties
  const sortedHooks = useMemo(() => {
    if (!hooks) return null;
    const hasScores = postTypeScores && Object.keys(postTypeScores).length > 0;
    if (!hasScores) return hooks;
    return [...hooks].sort((a, b) => {
      const scoreA = postTypeScores![a.type] ?? 0;
      const scoreB = postTypeScores![b.type] ?? 0;
      return scoreB - scoreA;
    });
  }, [hooks, postTypeScores]);

  const displayHooks = sortedHooks ?? hooks;
  const [selectedHookIdx, setSelectedHookIdx] = useState<number | null>(() => {
    if (persistedHook && displayHooks) {
      const idx = displayHooks.findIndex((h) => h.text === persistedHook);
      return idx >= 0 ? idx : null;
    }
    return null;
  });

  useEffect(() => {
    if (persistedHook && displayHooks) {
      const idx = displayHooks.findIndex((h) => h.text === persistedHook);
      setSelectedHookIdx(idx >= 0 ? idx : null);
    } else if (!persistedHook) {
      setSelectedHookIdx(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistedHook]);

  // The top hook gets a "recommended" badge only if it has a meaningfully positive score
  const topHookType = sortedHooks?.[0]?.type ?? "";
  const topScore = postTypeScores?.[topHookType] ?? null;
  const showTopRecommended = topScore !== null && topScore > 0.4;

  const handleCopy = () => {
    if (isRestricted) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyBrief = () => {
    if (!brief) return;
    const lines = brief.map((b) => `${b.key}: ${b.value}`).join("\n");
    navigator.clipboard.writeText(lines);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: delay * 0.07, ease: [0.23, 1, 0.32, 1] }}
      className="group bg-card rounded-2xl border border-border/50 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
    >
      {/* Card header */}
      <div className="px-4 py-3.5 border-b border-border/30 flex items-center justify-between gap-3 bg-muted/15">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0", config.bg)}>
            <Icon className={cn("w-3.5 h-3.5", config.color)} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">{config.label}</span>
              {item.index > 1 && (
                <span className="text-[10px] text-muted-foreground bg-muted rounded px-1.5 py-0.5 font-medium">
                  {rc.variation} {item.index}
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

        {!isRestricted && (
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
            {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="text-xs">{copied ? rc.copied : rc.copy}</span>
          </Button>
        )}
      </div>

      {/* Hook options — always visible */}
      {hooks && hooks.length > 0 && (
        <div className="border-b border-border/40">
          <div className="flex items-center gap-2 px-4 pt-3 pb-1.5">
            <Zap className="w-3.5 h-3.5 text-upgrade shrink-0" />
            <span className="text-[11px] font-semibold text-upgrade/80">
              {rc.hookOptions}
            </span>
          </div>
          <div className="px-3 pb-3 grid grid-cols-2 gap-1.5">
            {(sortedHooks ?? []).slice(0, 4).map((hook, i) => (
              <HookRow
                key={`${hook.type}-${i}`}
                hook={hook}
                index={i}
                selected={selectedHookIdx === i}
                isRecommended={i === 0 && showTopRecommended}
                onSelect={() => {
                  const newIdx = i === selectedHookIdx ? null : i;
                  setSelectedHookIdx(newIdx);
                  if (onHookSelect && displayHooks) {
                    const h = displayHooks[newIdx ?? -1];
                    if (h) onHookSelect(h.text, h.type);
                    else onHookSelect("", "");
                  }
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Content — scrollable when constrained in detail view */}
      <div className={cn("p-4 flex-1 relative", constrainHeight && "min-h-0 overflow-y-auto max-h-[60vh]")}>
        <p className={cn("whitespace-pre-wrap text-sm leading-relaxed text-foreground/80", isRestricted && "blur-sm select-none")}>{text}</p>
        {isRestricted && (
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-card/30 to-card/80 pointer-events-none" />
        )}
      </div>

      {isRestricted && <RestrictedOverlay />}

      {/* Visual brief */}
      {brief && (
        <div className="border-t border-border/40">
          <div
            role="button"
            tabIndex={0}
            onClick={() => setBriefExpanded((v) => !v)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setBriefExpanded((v) => !v); } }}
            className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80">
                {rc.visualBrief}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {briefExpanded && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleCopyBrief(); }}
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded transition-all",
                    copiedBrief ? "text-green-600" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {copiedBrief ? <CheckCircle2 className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedBrief ? rc.copied : rc.copyBrief}
                </button>
              )}
              {briefExpanded
                ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" />
                : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
            </div>
          </div>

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
                        {rc.briefLabels[key] ?? key}
                      </p>
                      <p className="text-xs text-foreground/75 leading-snug">{value}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {(item.type === "linkedin_post" || item.type === "linkedin_angles") && !isRestricted && (
        <div className="border-t border-border/30 px-4 py-2.5">
          <button
            type="button"
            onClick={() => openFeaturePriority()}
            className="flex items-center gap-2 text-[12px] text-muted-foreground/50 hover:text-[#0A66C2] transition-colors duration-150 group"
          >
            <Linkedin className="w-3.5 h-3.5 shrink-0 group-hover:text-[#0A66C2] transition-colors" />
            <span>Post to LinkedIn</span>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/35 group-hover:text-[#0A66C2]/60 ml-0.5">
              · coming soon
            </span>
          </button>
        </div>
      )}

      {canUndo && onUndo && !isDanishifying && !isAdjusting && (
        <UndoBar onUndo={onUndo} />
      )}

      {onDanishify && !isRestricted && (
        <div className="border-t border-border/40 bg-muted/10 px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-[hsl(var(--brand))] shrink-0" />
            <span className="text-[11px] text-muted-foreground/80 truncate">
              {t.resultCard.danishifyHint}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onDanishify(text)}
            disabled={isDanishifying}
            className={cn(
              "text-xs font-semibold px-3 py-1.5 rounded-lg transition-all duration-150 flex items-center gap-1.5 shrink-0",
              !isDanishifying
                ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))] hover:opacity-90"
                : "bg-muted text-muted-foreground/50 cursor-not-allowed"
            )}
          >
            {isDanishifying && <Sparkles className="w-3 h-3 animate-pulse shrink-0" />}
            {isDanishifying ? t.resultCard.danishifying : t.resultCard.danishify}
          </button>
        </div>
      )}

      {onAdjust && (
        <LengthAdjuster
          onAdjust={onAdjust}
          isAdjusting={isAdjusting}
          t={t.lengthAdjuster}
          charCount={text.length}
          platform={item.type}
          locale={locale}
        />
      )}
    </motion.div>
  );
}

// ─── ResultCard (dispatcher) ──────────────────────────────────────────────────

export function ResultCard({ item, delay = 0, showLanguage = false, onAdjust, isAdjusting, onDanishify, isDanishifying, canUndo, onUndo, postTypeScores, onUpgrade, constrainHeight, persistedHook, onHookSelect }: ResultCardProps) {
  const { user, generationLimitsEnabled } = useAuth();
  const { t } = useI18n();
  const tier = user?.tier ?? "trial";
  const isRestricted = generationLimitsEnabled && tier === "limited";

  const inner = item.type === "content_pack"
    ? <ContentPackCard item={item} delay={delay} showLanguage={showLanguage} onAdjust={onAdjust} isAdjusting={isAdjusting} onDanishify={onDanishify} isDanishifying={isDanishifying} canUndo={canUndo} onUndo={onUndo} />
    : item.type === "linkedin_angles"
    ? <MultiAngleCard item={item} delay={delay} showLanguage={showLanguage} onAdjust={onAdjust} isAdjusting={isAdjusting} onDanishify={onDanishify} isDanishifying={isDanishifying} canUndo={canUndo} onUndo={onUndo} />
    : <StandardResultCard item={item} delay={delay} showLanguage={showLanguage} onAdjust={onAdjust} isAdjusting={isAdjusting} onDanishify={onDanishify} isDanishifying={isDanishifying} canUndo={canUndo} onUndo={onUndo} postTypeScores={postTypeScores} constrainHeight={constrainHeight} persistedHook={persistedHook} onHookSelect={onHookSelect} />;

  return (
    <RestrictedCtx.Provider value={isRestricted}>
      <UpgradeCtx.Provider value={onUpgrade}>
        <RcI18nCtx.Provider value={t.resultCard}>
          {inner}
        </RcI18nCtx.Provider>
      </UpgradeCtx.Provider>
    </RestrictedCtx.Provider>
  );
}
