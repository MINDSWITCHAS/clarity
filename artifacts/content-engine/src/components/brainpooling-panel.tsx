import { useState, useCallback, useRef, useEffect } from "react";
import { RotateCcw, X, Pencil, ArrowRight, Plus } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/use-i18n";
import { translations } from "@/i18n/translations";
import { InfoModal } from "@/components/info-modal";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from "framer-motion";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ── Data model ──────────────────────────────────────────────────────────────
export interface BrainpoolingData {
  hvad_vil_du_kommunikere: string;
  hvem_er_din_maalgruppe: string;
  problemer_du_loeser: string;
  stil_chips: string[];
  stil_custom: string;
  undgaa_dette_chips: string[];
  undgaa_dette_custom: string;
  skabelon_key: string;
}

// ── Skabeloner metadata (locale-independent keys + chip indices) ─────────────
const SKABELONER_META = [
  { key: "konsulent",   stilChipIndices: [0, 1, 2, 3], undgaaChipIndices: [4, 1] },
  { key: "b2b",        stilChipIndices: [7, 0, 5],    undgaaChipIndices: [4, 1] },
  { key: "detailhandel", stilChipIndices: [6, 11, 8], undgaaChipIndices: [4, 1] },
  { key: "kreativ",    stilChipIndices: [9, 10, 6],   undgaaChipIndices: [4, 1] },
  { key: "jobsogende", stilChipIndices: [8, 4, 5],    undgaaChipIndices: [4, 1] },
] as const;

export const EMPTY_DATA: BrainpoolingData = {
  hvad_vil_du_kommunikere: "",
  hvem_er_din_maalgruppe: "",
  problemer_du_loeser: "",
  stil_chips: [],
  stil_custom: "",
  undgaa_dette_chips: [],
  undgaa_dette_custom: "",
  skabelon_key: "skab_din_egen",
};

const DEFAULT_DATA: BrainpoolingData = { ...EMPTY_DATA };

// ── Persistence ─────────────────────────────────────────────────────────────
const LS_KEY = (projectId: number) => `ce-brainpooling2-${projectId}`;

function load(projectId: number): BrainpoolingData {
  try {
    const raw = localStorage.getItem(LS_KEY(projectId));
    if (raw) return { ...DEFAULT_DATA, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_DATA };
}

function save(projectId: number, data: BrainpoolingData) {
  try { localStorage.setItem(LS_KEY(projectId), JSON.stringify(data)); } catch {}
}

// ── Public API ───────────────────────────────────────────────────────────────
export function readBrainpooling(projectId: number): BrainpoolingData {
  return load(projectId);
}

export function brainpoolingAsContext(data: BrainpoolingData): string {
  const stilValue = [...new Set([
    ...data.stil_chips,
    ...(data.stil_custom.trim() ? data.stil_custom.split(",").map(v => v.trim()).filter(Boolean) : []),
  ])].join(", ");
  const undgaaValue = [...new Set([
    ...data.undgaa_dette_chips,
    ...(data.undgaa_dette_custom.trim() ? data.undgaa_dette_custom.split(",").map(v => v.trim()).filter(Boolean) : []),
  ])].join(", ");

  const lines: string[] = [];
  if (data.hvad_vil_du_kommunikere.trim())
    lines.push(`Hvad vil du kommunikere: ${data.hvad_vil_du_kommunikere.trim()}`);
  if (data.hvem_er_din_maalgruppe.trim())
    lines.push(`Hvem er din målgruppe: ${data.hvem_er_din_maalgruppe.trim()}`);
  if (data.problemer_du_loeser.trim())
    lines.push(`Problemer du løser: ${data.problemer_du_loeser.trim()}`);
  if (stilValue)
    lines.push(`Stil: ${stilValue}`);
  if (undgaaValue)
    lines.push(`Undgå dette: ${undgaaValue}`);
  if (!lines.length) return "";
  return `[BRAINPOOLING KONTEKST]\n${lines.join("\n")}\n[/BRAINPOOLING KONTEKST]`;
}

// ── Chip selector component ──────────────────────────────────────────────────
function ChipSelector({
  chips,
  selected,
  customValue,
  onToggle,
  onCustomChange,
  onRemoveCustom,
  placeholder,
  addChipLabel,
}: {
  chips: string[];
  selected: string[];
  customValue: string;
  onToggle: (chip: string) => void;
  onCustomChange: (val: string) => void;
  onRemoveCustom: (chip: string) => void;
  placeholder: string;
  addChipLabel: string;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputVal, setInputVal] = useState("");
  const [showInput, setShowInput] = useState(false);

  const commit = () => {
    const val = inputVal.trim();
    if (val) {
      onCustomChange(val);
      setInputVal("");
    }
    setShowInput(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); commit(); }
    if (e.key === "Escape") { setInputVal(""); setShowInput(false); }
  };

  const openInput = () => {
    setShowInput(true);
    setTimeout(() => inputRef.current?.focus(), 10);
  };

  return (
    <div className="space-y-2">
      {/* Chip row */}
      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => {
          const active = selected.includes(chip);
          return (
            <button
              key={chip}
              type="button"
              onClick={() => onToggle(chip)}
              className={cn(
                "text-xs px-2.5 py-1 rounded-full border transition-all",
                active
                  ? "bg-brand text-brand-foreground border-brand font-medium"
                  : "bg-background border-border/60 text-foreground/60 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
              )}
            >
              {chip}
            </button>
          );
        })}
        {/* Custom chips — toggleable + deletable */}
        {customValue.split(",").map(v => v.trim()).filter(Boolean).map((chip) => {
          const active = selected.includes(chip);
          return (
            <span
              key={chip}
              className={cn(
                "text-xs px-2.5 py-1 rounded-full border font-medium flex items-center gap-1 transition-all",
                active
                  ? "bg-brand text-brand-foreground border-brand"
                  : "bg-background border-border/60 text-foreground/60"
              )}
            >
              <button type="button" onClick={() => onToggle(chip)} className="leading-none">{chip}</button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onRemoveCustom(chip); }}
                className={cn(
                  "ml-0.5 p-0.5 rounded-full transition-colors cursor-pointer shrink-0",
                  active
                    ? "text-brand-foreground/70 hover:text-white hover:bg-white/20"
                    : "text-foreground/40 hover:text-destructive hover:bg-destructive/10"
                )}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          );
        })}
        {/* Always-visible add button */}
        {!showInput && (
          <button
            type="button"
            onClick={openInput}
            className="text-xs px-3 py-1 rounded-full border-2 border-dashed border-brand/50 text-brand font-semibold flex items-center gap-1 hover:border-brand hover:bg-brand/5 transition-all"
          >
            <Plus className="w-3 h-3 shrink-0" />
            {addChipLabel}
          </button>
        )}
      </div>

      {/* Expandable input row */}
      {showInput && (
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => { if (!inputVal.trim()) setShowInput(false); }}
            placeholder={placeholder}
            className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-brand/40 bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand/60 transition-colors"
          />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={commit}
            className={cn(
              "text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors",
              inputVal.trim()
                ? "bg-brand text-white hover:bg-brand/90"
                : "bg-muted text-muted-foreground cursor-default"
            )}
          >
            {t.brainpooling.addChipConfirm}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
interface BrainpoolingPanelProps {
  projectId: number;
  hideTemplates?: boolean;
  language?: "danish" | "english";
  onLanguageChange?: (lang: "danish" | "english") => void;
}

export function BrainpoolingPanel({ projectId, hideTemplates = false, language, onLanguageChange }: BrainpoolingPanelProps) {
  const { locale, t } = useI18n();
  const tb = t.brainpooling;
  const [data, setDataRaw] = useState<BrainpoolingData>(() => load(projectId));
  const [nudgeDismissed, setNudgeDismissed] = useState(false);

  const setData = useCallback((next: BrainpoolingData) => {
    setDataRaw(next);
    save(projectId, next);
  }, [projectId]);

  const setField = useCallback(<K extends keyof BrainpoolingData>(key: K, val: BrainpoolingData[K]) => {
    setNudgeDismissed(true);
    setDataRaw((prev) => {
      const next = { ...prev, [key]: val, skabelon_key: "custom" };
      save(projectId, next);
      return next;
    });
  }, [projectId]);

  const applySkabelon = useCallback((meta: typeof SKABELONER_META[number] | null) => {
    if (!meta) {
      setData({ ...EMPTY_DATA });
      setNudgeDismissed(false);
    } else {
      const tpl = tb.skabeloner.find((s) => s.key === meta.key);
      if (!tpl) return;
      setData({
        hvad_vil_du_kommunikere: tpl.hvad_vil_du_kommunikere,
        hvem_er_din_maalgruppe: tpl.hvem_er_din_maalgruppe,
        problemer_du_loeser: tpl.problemer_du_loeser,
        stil_chips: meta.stilChipIndices.map((i) => tb.stilChips[i]),
        stil_custom: "",
        undgaa_dette_chips: meta.undgaaChipIndices.map((i) => tb.undgaaChips[i]),
        undgaa_dette_custom: "",
        skabelon_key: meta.key,
      });
      setNudgeDismissed(false);
    }
  }, [setData, tb]);

  const resetToDefault = useCallback(() => {
    setData({ ...EMPTY_DATA });
  }, [setData]);

  const prevLocaleRef = useRef(locale);

  useEffect(() => {
    const prevLocale = prevLocaleRef.current;
    prevLocaleRef.current = locale;
    if (prevLocale === locale) return;

    const activeKey = data.skabelon_key;

    if (activeKey !== "custom" && activeKey !== "skab_din_egen") {
      const meta = SKABELONER_META.find((m) => m.key === activeKey);
      if (meta) applySkabelon(meta);
      return;
    }

    const oldChips = translations[prevLocale].brainpooling;
    const newChips = translations[locale].brainpooling;

    const translateChips = (stored: string[], oldList: string[], newList: string[]): string[] =>
      stored.map((chip) => {
        const idx = oldList.indexOf(chip);
        return idx >= 0 && idx < newList.length ? newList[idx] : chip;
      });

    const nextStil = translateChips(data.stil_chips, oldChips.stilChips, newChips.stilChips);
    const nextUndgaa = translateChips(data.undgaa_dette_chips, oldChips.undgaaChips, newChips.undgaaChips);

    const updated = { ...data, stil_chips: nextStil, undgaa_dette_chips: nextUndgaa };
    setData(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);

  const toggleChip = useCallback((field: "stil_chips" | "undgaa_dette_chips", chip: string) => {
    setDataRaw((prev) => {
      const arr = prev[field];
      const next = arr.includes(chip) ? arr.filter(c => c !== chip) : [...arr, chip];
      const updated = { ...prev, [field]: next, skabelon_key: "custom" };
      save(projectId, updated);
      return updated;
    });
  }, [projectId]);

  const removeCustomChip = useCallback((field: "stil_custom" | "undgaa_dette_custom", chip: string) => {
    const activeField = field === "stil_custom" ? "stil_chips" : "undgaa_dette_chips";
    setDataRaw((prev) => {
      const newPool = prev[field].split(",").map(v => v.trim()).filter(v => v && v !== chip).join(", ");
      const newActive = prev[activeField].filter(c => c !== chip);
      const updated = { ...prev, [field]: newPool, [activeField]: newActive, skabelon_key: "custom" };
      save(projectId, updated);
      return updated;
    });
  }, [projectId]);

  const addCustomChips = useCallback((field: "stil_custom" | "undgaa_dette_custom", val: string) => {
    const activeField = field === "stil_custom" ? "stil_chips" : "undgaa_dette_chips";
    setDataRaw((prev) => {
      const existing = prev[field] ? prev[field].split(",").map(v => v.trim()).filter(Boolean) : [];
      const newLabels = val.split(",").map(v => v.trim()).filter(Boolean);
      const newVal = [...existing, ...newLabels].join(", ");
      const updatedActive = [...prev[activeField], ...newLabels.filter(c => !prev[activeField].includes(c))];
      const updated = { ...prev, [field]: newVal, [activeField]: updatedActive, skabelon_key: "custom" };
      save(projectId, updated);
      return updated;
    });
  }, [projectId]);

  const activeSkabelon = SKABELONER_META.find(s => s.key === data.skabelon_key) ?? null;
  const isSkabDinEgen = data.skabelon_key === "skab_din_egen" || data.skabelon_key === "custom";

  const fields = tb.fields as {
    hvad_vil_du_kommunikere: string;
    hvad_vil_du_kommunikere_help: string;
    stil: string;
    stil_help: string;
    sprog: string;
    sprogDansk: string;
    sprogInternational: string;
    undgaa_dette: string;
    undgaa_dette_help: string;
  };

  return (
    <div className="space-y-5">
      {/* ── Header row with reset — only shown in full panel (not content window) ── */}
      {!hideTemplates && (
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">{tb.title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{tb.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={resetToDefault}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border/60 rounded-lg px-2.5 py-1.5 hover:bg-muted/40 transition-all"
          >
            <RotateCcw className="w-3 h-3" />
            {tb.reset}
          </button>
        </div>
      )}

      {/* ── Skabeloner row ── */}
      {!hideTemplates && (<div>
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest mb-2">
          {tb.skabelonerLabel}
        </p>
        <div className="flex flex-wrap gap-2">
          {/* Skab din egen — first and visually prominent */}
          <button
            type="button"
            onClick={() => applySkabelon(null)}
            className={cn(
              "text-xs px-3 py-1.5 rounded-lg border transition-all font-bold",
              isSkabDinEgen
                ? "bg-[hsl(var(--brand))] text-[hsl(var(--brand-foreground))] border-[hsl(var(--brand-border))] shadow-sm"
                : "bg-[hsl(var(--brand-muted))] border-[hsl(var(--brand-border))] text-[hsl(var(--brand))] hover:bg-[hsl(var(--brand))] hover:text-[hsl(var(--brand-foreground))] hover:border-[hsl(var(--brand))]"
            )}
          >
            {tb.skabDinEgen}
          </button>

          {/* Named skabeloner */}
          {SKABELONER_META.map((meta, i) => {
            const active = activeSkabelon?.key === meta.key && !isSkabDinEgen;
            const tplName = tb.skabeloner[i]?.name ?? meta.key;
            return (
              <button
                key={meta.key}
                type="button"
                onClick={() => applySkabelon(meta)}
                className={cn(
                  "text-xs font-medium px-3 py-1.5 rounded-lg border transition-all",
                  active
                    ? "bg-brand text-brand-foreground border-brand shadow-sm"
                    : "bg-card border-border/60 text-foreground/70 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                )}
              >
                {tplName}
              </button>
            );
          })}
        </div>
        {!isSkabDinEgen && activeSkabelon && (
          <p className="text-[11px] text-muted-foreground mt-2">
            {tb.skabelonerHelper}
          </p>
        )}
      </div>)}

      {/* ── Nudge: shown when a template is active and not yet dismissed ── */}
      <AnimatePresence>
        {!hideTemplates && !isSkabDinEgen && !nudgeDismissed && (
          <motion.div
            key="nudge"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
            className="relative rounded-2xl border border-brand/20 bg-brand/[0.05] overflow-hidden"
          >
            {/* Left accent bar */}
            <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-brand/40 rounded-l-2xl" />

            <div className="px-5 py-4 pl-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Pencil className="w-3.5 h-3.5 text-brand shrink-0" />
                    <p className="text-[13px] font-semibold text-foreground">{(tb.nudge as { title: string; body: string; cta: string; tip: string }).title}</p>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                    {(tb.nudge as { title: string; body: string; cta: string; tip: string }).body}
                  </p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setNudgeDismissed(true)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-brand hover:text-brand/80 bg-brand/10 hover:bg-brand/15 border border-brand/20 rounded-lg px-3 py-1.5 transition-colors"
                    >
                      {(tb.nudge as { title: string; body: string; cta: string; tip: string }).cta}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <p className="text-[11px] text-muted-foreground/60 italic">
                      {(tb.nudge as { title: string; body: string; cta: string; tip: string }).tip}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNudgeDismissed(true)}
                  className="shrink-0 text-muted-foreground/30 hover:text-muted-foreground transition-colors mt-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Fields ── */}
      <div className="space-y-5">
        {/* Brand auto-note */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border/40">
          <span className="text-[10px] text-muted-foreground/60">✦</span>
          <p className="text-[11px] text-muted-foreground leading-snug">
            {(tb as { brandAutoNote?: string }).brandAutoNote}
          </p>
        </div>

        {/* Field 4: Stil — chips + custom */}
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <label className="text-sm font-semibold text-foreground">
              {fields.stil}
            </label>
            <InfoModal title={t.infoModals.fields.stil.title} body={t.infoModals.fields.stil.body} />
          </div>
          <p className="text-xs text-muted-foreground mb-2.5">{fields.stil_help}</p>
          <ChipSelector
            chips={tb.stilChips as unknown as string[]}
            selected={data.stil_chips}
            customValue={data.stil_custom}
            onToggle={(chip) => toggleChip("stil_chips", chip)}
            onCustomChange={(val) => addCustomChips("stil_custom", val)}
            onRemoveCustom={(chip) => removeCustomChip("stil_custom", chip)}
            placeholder={tb.addStilPlaceholder}
            addChipLabel={tb.addChip}
          />
        </div>

        {/* Language picker — between Stil and Undgå dette */}
        {onLanguageChange && (
          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold text-foreground mb-1">
              {fields.sprog}
              <InfoModal title={t.infoModals.fields.sprog.title} body={t.infoModals.fields.sprog.body} />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(["danish", "english"] as const).map((lang) => {
                const active = language === lang;
                const label = lang === "danish" ? fields.sprogDansk : fields.sprogInternational;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onLanguageChange(lang)}
                    className={cn(
                      "text-xs px-2.5 py-1 rounded-full border transition-all font-medium",
                      active
                        ? "bg-brand text-brand-foreground border-brand"
                        : "bg-background border-border/60 text-foreground/60 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Field 5: Undgå dette — chips + custom */}
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <label className="text-sm font-semibold text-foreground">
              {fields.undgaa_dette}
            </label>
            <InfoModal title={t.infoModals.fields.undgaaDette.title} body={t.infoModals.fields.undgaaDette.body} />
          </div>
          <p className="text-xs text-muted-foreground mb-2.5">{fields.undgaa_dette_help}</p>
          <ChipSelector
            chips={tb.undgaaChips as unknown as string[]}
            selected={data.undgaa_dette_chips}
            customValue={data.undgaa_dette_custom}
            onToggle={(chip) => toggleChip("undgaa_dette_chips", chip)}
            onCustomChange={(val) => addCustomChips("undgaa_dette_custom", val)}
            onRemoveCustom={(chip) => removeCustomChip("undgaa_dette_custom", chip)}
            placeholder={tb.addUndgaaPlaceholder}
            addChipLabel={tb.addChip}
          />
        </div>
      </div>
    </div>
  );
}
