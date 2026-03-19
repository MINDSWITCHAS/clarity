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
  Package2,
  Zap,
  Layers,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TYPE_CONFIG = {
  linkedin_post: { label: "LinkedIn", icon: Linkedin, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  x_post: { label: "X Post", icon: Twitter, color: "text-foreground", bg: "bg-foreground/8" },
  instagram_caption: { label: "Instagram", icon: Instagram, color: "text-[#E1306C]", bg: "bg-[#E1306C]/10" },
  facebook_post: { label: "Facebook", icon: Facebook, color: "text-[#1877F2]", bg: "bg-[#1877F2]/10" },
  presentation_outline: { label: "Presentation", icon: Presentation, color: "text-violet-600", bg: "bg-violet-50" },
  content_pack: { label: "Content Pack", icon: Package2, color: "text-primary", bg: "bg-primary/10" },
  linkedin_angles: { label: "3 Angles", icon: Layers, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
};

const BRIEF_LABELS: Record<string, string> = {
  Style: "Style", Colors: "Colors", Typography: "Type",
  Layout: "Layout", "Visual elements": "Visuals", Mood: "Mood",
};

const BRIEF_SEPARATOR_RE = /\n?---\n+VISUAL BRIEF:\n/;
const HOOKS_BLOCK_RE = /^HOOKS:\n([\s\S]*?)\n---\n/;

function parseContent(raw: string): {
  text: string;
  hooks: string[] | null;
  brief: Array<{ key: string; value: string }> | null;
} {
  let hooks: string[] | null = null;
  let rest = raw;

  const hooksMatch = raw.match(HOOKS_BLOCK_RE);
  if (hooksMatch) {
    const hooksBlock = hooksMatch[1];
    const parsed = hooksBlock
      .split("\n")
      .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
      .filter(Boolean);
    if (parsed.length > 0) hooks = parsed;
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

function CopyButton({ text, label = "Copy", size = "sm", className }: { text: string; label?: string; size?: "sm" | "xs"; className?: string }) {
  const { copied, copy } = useCopy(text);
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
          ? "text-green-600"
          : "text-muted-foreground hover:text-foreground",
        className
      )}
    >
      {copied ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
      {copied ? "Copied" : label}
    </button>
  );
}

// ─── VisualBriefPanel ──────────────────────────────────────────────────────────

function VisualBriefPanel({ raw }: { raw: string }) {
  const [open, setOpen] = useState(true);
  const lines = parseVisualBriefLines(raw);
  if (lines.length === 0) return null;
  const briefText = lines.map((b) => `${b.key}: ${b.value}`).join("\n");

  return (
    <div className="border-t border-border/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Palette className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80">
            Visual Brief
          </span>
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <span onClick={(e) => e.stopPropagation()}>
              <CopyButton text={briefText} label="Copy brief" size="xs" />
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
            <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5">
              {lines.map(({ key, value }) => (
                <div key={key} className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-0.5">
                    {BRIEF_LABELS[key] ?? key}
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

interface AngleSection {
  label: string;
  hooks: string[];
  text: string;
}

interface AnglesData {
  angles: AngleSection[];
  brief: Array<{ key: string; value: string }> | null;
}

function parseAngles(raw: string): AnglesData {
  const briefSplit = raw.split(BRIEF_SEPARATOR_RE);
  const mainContent = briefSplit[0].trim();
  const briefRaw = briefSplit.length > 1 ? briefSplit.slice(1).join("").trim() : "";
  const brief = parseVisualBriefLines(briefRaw);

  const chunks = mainContent.split(/\n---\n/);
  const angles: AngleSection[] = chunks
    .map((c) => c.trim())
    .filter(Boolean)
    .map((chunk) => {
      const firstNewline = chunk.indexOf("\n");
      const headerLine = firstNewline === -1 ? chunk : chunk.slice(0, firstNewline).trim();
      const body = firstNewline === -1 ? "" : chunk.slice(firstNewline + 1).trim();

      const labelMatch = headerLine.match(/^ANGLE\s*\d+[:.]\s*(.+)$/i);
      const label = labelMatch?.[1]?.trim() ?? headerLine;

      let hooks: string[] = [];
      let text = body;

      const hooksIdx = body.indexOf("HOOKS:\n");
      if (hooksIdx !== -1) {
        const afterHooks = body.slice(hooksIdx + 7);
        const blankLine = afterHooks.indexOf("\n\n");
        if (blankLine !== -1) {
          const hooksBlock = afterHooks.slice(0, blankLine);
          hooks = hooksBlock
            .split("\n")
            .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
            .filter(Boolean);
          const prior = body.slice(0, hooksIdx).trim();
          text = (prior ? prior + "\n\n" : "") + afterHooks.slice(blankLine + 2).trim();
        }
      }

      return { label, hooks, text };
    })
    .filter((a) => a.text || a.label);

  return { angles, brief: brief.length > 0 ? brief : null };
}

const ANGLE_COLORS: Array<{ badge: string; accent: string; hookBg: string; hookText: string }> = [
  { badge: "bg-[#0A66C2]/10 text-[#0A66C2]", accent: "border-[#0A66C2]/20", hookBg: "bg-amber-50/60", hookText: "text-amber-700/80" },
  { badge: "bg-orange-100 text-orange-700", accent: "border-orange-200/60", hookBg: "bg-amber-50/60", hookText: "text-amber-700/80" },
  { badge: "bg-emerald-100 text-emerald-700", accent: "border-emerald-200/60", hookBg: "bg-amber-50/60", hookText: "text-amber-700/80" },
];

function AngleTab({
  angle,
  colorIdx,
}: {
  angle: AngleSection;
  colorIdx: number;
}) {
  const [hooksOpen, setHooksOpen] = useState(true);
  const colors = ANGLE_COLORS[colorIdx] ?? ANGLE_COLORS[0];

  return (
    <div className="flex flex-col">
      {/* Hooks */}
      {angle.hooks.length > 0 && (
        <div className={cn("border-b border-border/40", colors.hookBg)}>
          <button
            type="button"
            onClick={() => setHooksOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 hover:brightness-95 transition-all text-left"
          >
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className={cn("text-[11px] font-semibold uppercase tracking-widest", colors.hookText)}>
                Hook options
              </span>
              <span className="text-[10px] text-amber-600/60 font-medium">{angle.hooks.length}</span>
            </div>
            {hooksOpen
              ? <ChevronUp className="w-3.5 h-3.5 text-amber-400/60" />
              : <ChevronDown className="w-3.5 h-3.5 text-amber-400/60" />}
          </button>
          <AnimatePresence initial={false}>
            {hooksOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="px-4 py-3 space-y-2 bg-amber-50/30">
                  {angle.hooks.map((hook, i) => (
                    <div key={i} className="flex items-start gap-2 group/hook">
                      <span className="text-[10px] font-bold text-amber-400 mt-0.5 shrink-0 w-4">{i + 1}</span>
                      <p className="flex-1 text-sm text-foreground/80 leading-snug">{hook}</p>
                      <CopyButton text={hook} size="xs" className="opacity-0 group-hover/hook:opacity-100 shrink-0" />
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Post text */}
      <div className="p-4 flex-1 relative group/angle">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">{angle.text}</p>
        <div className="absolute top-3 right-3 opacity-0 group-hover/angle:opacity-100 transition-opacity">
          <CopyButton text={angle.text} size="sm" />
        </div>
      </div>
    </div>
  );
}

function MultiAngleCard({ item, delay = 0, showLanguage = false }: ResultCardProps) {
  const { angles, brief } = parseAngles(item.content);
  const [activeTab, setActiveTab] = useState(0);
  const { copied: copiedAll, copy: copyAll } = useCopy(item.content);

  const copyAngle = () => {
    if (angles[activeTab]) {
      navigator.clipboard.writeText(angles[activeTab].text);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: delay * 0.07, ease: [0.23, 1, 0.32, 1] }}
      className="bg-card rounded-xl border border-[#0A66C2]/20 shadow-sm overflow-hidden flex flex-col"
    >
      {/* Card header */}
      <div className="px-4 py-3 border-b border-border/40 bg-[#0A66C2]/[0.03] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#0A66C2]/10 flex items-center justify-center shrink-0">
            <Layers className="w-3.5 h-3.5 text-[#0A66C2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">3 LinkedIn Angles</span>
              {showLanguage && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  {item.language === "danish" ? "🇩🇰 DK" : "🇬🇧 EN"}
                </span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">Insight · Contrarian · Practical</p>
          </div>
        </div>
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
          {copiedAll ? "Copied!" : "Copy all"}
        </Button>
      </div>

      {/* Tabs */}
      {angles.length > 0 && (
        <div className="border-b border-border/40 bg-muted/20 px-4 pt-2.5 pb-0 flex gap-1">
          {angles.map((angle, i) => {
            const colors = ANGLE_COLORS[i] ?? ANGLE_COLORS[0];
            return (
              <button
                key={i}
                type="button"
                onClick={() => setActiveTab(i)}
                className={cn(
                  "px-3 py-1.5 text-xs font-medium rounded-t-md border-b-2 transition-all",
                  activeTab === i
                    ? cn("border-[#0A66C2] text-[#0A66C2] bg-background", colors.badge.split(" ")[0])
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold mr-1.5", colors.badge)}>
                  {i + 1}
                </span>
                {angle.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Active angle */}
      <AnimatePresence mode="wait">
        {angles[activeTab] && (
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <AngleTab angle={angles[activeTab]} colorIdx={activeTab} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Visual brief */}
      {brief && <VisualBriefPanel raw={brief.map((b) => `• ${b.key}: ${b.value}`).join("\n")} />}
    </motion.div>
  );
}

// ─── ContentPackCard ──────────────────────────────────────────────────────────

const PACK_SECTION_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  "HOOKS": { icon: Zap, color: "text-amber-600", bg: "bg-amber-50" },
  "MAIN POST (LinkedIn)": { icon: Linkedin, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  "SHORT POSTS": { icon: Twitter, color: "text-foreground", bg: "bg-foreground/8" },
  "PRESENTATION": { icon: Presentation, color: "text-violet-600", bg: "bg-violet-50" },
};

function PackSectionPanel({ section, defaultOpen = true }: { section: PackSection; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const cfg = PACK_SECTION_CONFIG[section.header] ?? { icon: Package2, color: "text-primary", bg: "bg-primary/10" };
  const Icon = cfg.icon;

  if (section.header === "VISUAL BRIEF") {
    return <VisualBriefPanel raw={section.raw} />;
  }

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
          <span className="text-xs font-semibold text-foreground/80">{section.header}</span>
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
  const xMatch = raw.match(/^X:\s*([\s\S]*?)(?=\nInstagram:|$)/m);
  const igMatch = raw.match(/Instagram:\s*([\s\S]*?)$/m);
  const xText = xMatch?.[1]?.trim() ?? "";
  const igText = igMatch?.[1]?.trim() ?? "";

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
      {igText && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              <Instagram className="w-3 h-3 text-[#E1306C]" />
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Instagram</span>
            </div>
            <CopyButton text={igText} size="xs" />
          </div>
          <p className="whitespace-pre-wrap text-sm text-foreground/80 leading-relaxed bg-muted/30 rounded-lg px-3 py-2">
            {igText}
          </p>
        </div>
      )}
    </div>
  );
}

function ContentPackCard({ item, delay = 0, showLanguage = false }: ResultCardProps) {
  const sections = parseContentPack(item.content);
  const { copied: copiedAll, copy: copyAll } = useCopy(item.content);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: delay * 0.07, ease: [0.23, 1, 0.32, 1] }}
      className="bg-card rounded-xl border border-primary/20 shadow-sm overflow-hidden flex flex-col"
    >
      {/* Pack header */}
      <div className="px-4 py-3 border-b border-border/40 bg-primary/[0.03] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Package2 className="w-3.5 h-3.5 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Content Pack</span>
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
            <p className="text-[10px] text-muted-foreground">
              Hooks · LinkedIn · X · Instagram · Presentation · Visual Brief
            </p>
          </div>
        </div>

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
          {copiedAll ? "Copied!" : "Copy all"}
        </Button>
      </div>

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
    </motion.div>
  );
}

// ─── ResultCard props ─────────────────────────────────────────────────────────

export interface ResultCardProps {
  item: GeneratedContentItem;
  delay?: number;
  showLanguage?: boolean;
}

// ─── StandardResultCard ───────────────────────────────────────────────────────

function StandardResultCard({ item, delay = 0, showLanguage = false }: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [briefExpanded, setBriefExpanded] = useState(true);

  const config = TYPE_CONFIG[item.type as keyof typeof TYPE_CONFIG] || TYPE_CONFIG.linkedin_post;
  const Icon = config.icon;
  const { text, hooks, brief } = parseContent(item.content);
  const [hooksExpanded, setHooksExpanded] = useState(true);

  const handleCopy = () => {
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
      className="group bg-card rounded-xl border border-border/50 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
    >
      {/* Card header */}
      <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between gap-3 bg-muted/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0", config.bg)}>
            <Icon className={cn("w-3.5 h-3.5", config.color)} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">{config.label}</span>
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
          {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span className="text-xs">{copied ? "Copied!" : "Copy"}</span>
        </Button>
      </div>

      {/* Hook options */}
      {hooks && hooks.length > 0 && (
        <div className="border-b border-border/40">
          <button
            type="button"
            onClick={() => setHooksExpanded((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 bg-amber-50/60 hover:bg-amber-50 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-700/80">
                Hook options
              </span>
              <span className="text-[10px] text-amber-600/60 font-medium">{hooks.length}</span>
            </div>
            {hooksExpanded
              ? <ChevronUp className="w-3.5 h-3.5 text-amber-400/60" />
              : <ChevronDown className="w-3.5 h-3.5 text-amber-400/60" />}
          </button>
          <AnimatePresence initial={false}>
            {hooksExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="px-4 py-3 space-y-2 bg-amber-50/30">
                  {hooks.map((hook, i) => (
                    <div key={i} className="flex items-start gap-2 group/hook">
                      <span className="text-[10px] font-bold text-amber-400 mt-0.5 shrink-0 w-4">{i + 1}</span>
                      <p className="flex-1 text-sm text-foreground/80 leading-snug">{hook}</p>
                      <CopyButton text={hook} size="xs" className="opacity-0 group-hover/hook:opacity-100 shrink-0" />
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Content */}
      <div className="p-4 flex-1">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">{text}</p>
      </div>

      {/* Visual brief */}
      {brief && (
        <div className="border-t border-border/40">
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
                    copiedBrief ? "text-green-600" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {copiedBrief ? <CheckCircle2 className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedBrief ? "Copied" : "Copy brief"}
                </button>
              )}
              {briefExpanded
                ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" />
                : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
            </div>
          </button>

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
                      <p className="text-xs text-foreground/75 leading-snug">{value}</p>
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

// ─── ResultCard (dispatcher) ──────────────────────────────────────────────────

export function ResultCard({ item, delay = 0, showLanguage = false }: ResultCardProps) {
  if (item.type === "content_pack") {
    return <ContentPackCard item={item} delay={delay} showLanguage={showLanguage} />;
  }
  if (item.type === "linkedin_angles") {
    return <MultiAngleCard item={item} delay={delay} showLanguage={showLanguage} />;
  }
  return <StandardResultCard item={item} delay={delay} showLanguage={showLanguage} />;
}
