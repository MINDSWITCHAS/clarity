import { useState, useCallback, useRef } from "react";
import { RotateCcw, X } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/use-i18n";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ── Chip constants (Danish, consistent across locales) ─────────────────────
export const STIL_CHIPS = [
  "Klar", "Struktureret", "Rolig", "Analytisk", "Direkte", "Troværdig",
  "Inspirerende", "Professionel", "Personlig", "Skarp", "Udfordrende", "Igangsættende",
];

export const UNDGAA_CHIPS = [
  "For langt", "Klichéer", "Gentagelser", "For teknisk", "Buzzy words",
  "For generisk", "For kedelig", "Overforklaret", "For aggressiv",
  "Upersonligt", "For kompleks", "For intern jargon",
];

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

// ── Skabeloner definitions ──────────────────────────────────────────────────
export type SkabelonDef = Omit<BrainpoolingData, "skabelon_key"> & { key: string; name: string };

// Same undgå defaults across all templates per spec
const UNDGAA_DEFAULTS = ["For generisk", "Klichéer"];

export const SKABELONER: SkabelonDef[] = [
  {
    key: "konsulent",
    name: "Konsulent",
    hvad_vil_du_kommunikere: "Jeg vil dele indsigter fra mit arbejde, mine perspektiver og konkrete erfaringer fra cases.",
    hvem_er_din_maalgruppe: "Ledere, beslutningstagere og virksomheder.",
    problemer_du_loeser: "Uklar retning, ineffektiv struktur og manglende overblik.",
    stil_chips: ["Klar", "Struktureret", "Rolig", "Analytisk"],
    stil_custom: "",
    undgaa_dette_chips: [...UNDGAA_DEFAULTS],
    undgaa_dette_custom: "",
  },
  {
    key: "b2b",
    name: "B2B virksomhed",
    hvad_vil_du_kommunikere: "Jeg vil forklare, hvad vi laver, hvordan vi skaber værdi, og hvordan vi hjælper vores kunder.",
    hvem_er_din_maalgruppe: "Beslutningstagere og virksomheder.",
    problemer_du_loeser: "Uklare ydelser, lav synlighed og manglende differentiering.",
    stil_chips: ["Professionel", "Klar", "Troværdig"],
    stil_custom: "",
    undgaa_dette_chips: [...UNDGAA_DEFAULTS],
    undgaa_dette_custom: "",
  },
  {
    key: "detailhandel",
    name: "Detailhandel",
    hvad_vil_du_kommunikere: "Jeg vil vise produkter, fortælle historier og skabe lyst til køb.",
    hvem_er_din_maalgruppe: "Kunder og forbrugere.",
    problemer_du_loeser: "Lav synlighed, lav konvertering og uklare produkter.",
    stil_chips: ["Inspirerende", "Igangsættende", "Personlig"],
    stil_custom: "",
    undgaa_dette_chips: [...UNDGAA_DEFAULTS],
    undgaa_dette_custom: "",
  },
  {
    key: "kreativ",
    name: "Kreativ / marketing",
    hvad_vil_du_kommunikere: "Jeg vil dele idéer, kampagner, kreative tanker og cases fra mit arbejde.",
    hvem_er_din_maalgruppe: "Kunder, følgere og samarbejdspartnere.",
    problemer_du_loeser: "Manglende opmærksomhed, lavt engagement og uklare budskaber.",
    stil_chips: ["Skarp", "Udfordrende", "Inspirerende"],
    stil_custom: "",
    undgaa_dette_chips: [...UNDGAA_DEFAULTS],
    undgaa_dette_custom: "",
  },
  {
    key: "jobsogende",
    name: "Ledig / jobsøgende",
    hvad_vil_du_kommunikere: "Jeg vil fortælle, hvem jeg er, hvad jeg kan, og hvad jeg søger.",
    hvem_er_din_maalgruppe: "Arbejdsgivere, netværk og relevante kontakter.",
    problemer_du_loeser: "Manglende synlighed, uklar profil og svært ved at skille mig ud.",
    stil_chips: ["Personlig", "Direkte", "Troværdig"],
    stil_custom: "",
    undgaa_dette_chips: [...UNDGAA_DEFAULTS],
    undgaa_dette_custom: "",
  },
];

const DEFAULT_SKABELON = SKABELONER[0]; // Konsulent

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

function fromSkabelon(s: SkabelonDef): BrainpoolingData {
  return {
    hvad_vil_du_kommunikere: s.hvad_vil_du_kommunikere,
    hvem_er_din_maalgruppe: s.hvem_er_din_maalgruppe,
    problemer_du_loeser: s.problemer_du_loeser,
    stil_chips: [...s.stil_chips],
    stil_custom: s.stil_custom,
    undgaa_dette_chips: [...s.undgaa_dette_chips],
    undgaa_dette_custom: s.undgaa_dette_custom,
    skabelon_key: s.key,
  };
}

const DEFAULT_DATA: BrainpoolingData = fromSkabelon(DEFAULT_SKABELON);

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
  const stilValue = [
    ...data.stil_chips,
    ...(data.stil_custom.trim() ? [data.stil_custom.trim()] : []),
  ].join(", ");
  const undgaaValue = [
    ...data.undgaa_dette_chips,
    ...(data.undgaa_dette_custom.trim() ? [data.undgaa_dette_custom.trim()] : []),
  ].join(", ");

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
  placeholder,
}: {
  chips: string[];
  selected: string[];
  customValue: string;
  onToggle: (chip: string) => void;
  onCustomChange: (val: string) => void;
  placeholder: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputVal, setInputVal] = useState(customValue);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && inputVal.trim()) {
      e.preventDefault();
      onCustomChange(inputVal.trim());
      setInputVal("");
    }
  };

  return (
    <div className="space-y-2.5">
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
        {/* Custom chips rendered */}
        {customValue.split(",").map(v => v.trim()).filter(Boolean).map((chip) => (
          <span
            key={chip}
            className="text-xs px-2.5 py-1 rounded-full border bg-brand/10 text-brand border-brand/30 font-medium flex items-center gap-1"
          >
            {chip}
            <button
              type="button"
              onClick={() => {
                const rest = customValue.split(",").map(v => v.trim()).filter(v => v && v !== chip).join(", ");
                onCustomChange(rest);
              }}
              className="hover:text-destructive transition-colors"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-border/60 bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand/40 transition-colors"
        />
        {inputVal.trim() && (
          <button
            type="button"
            onClick={() => {
              onCustomChange(inputVal.trim());
              setInputVal("");
            }}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-brand/10 text-brand border border-brand/20 hover:bg-brand/15 transition-colors font-medium"
          >
            Tilføj
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
interface BrainpoolingPanelProps {
  projectId: number;
}

export function BrainpoolingPanel({ projectId }: BrainpoolingPanelProps) {
  const { t } = useI18n();
  const tb = t.brainpooling;
  const [data, setDataRaw] = useState<BrainpoolingData>(() => load(projectId));

  const setData = useCallback((next: BrainpoolingData) => {
    setDataRaw(next);
    save(projectId, next);
  }, [projectId]);

  const setField = useCallback(<K extends keyof BrainpoolingData>(key: K, val: BrainpoolingData[K]) => {
    setDataRaw((prev) => {
      const next = { ...prev, [key]: val, skabelon_key: "custom" };
      save(projectId, next);
      return next;
    });
  }, [projectId]);

  const applySkabelon = useCallback((s: SkabelonDef | null) => {
    if (!s) {
      setData({ ...EMPTY_DATA });
    } else {
      setData(fromSkabelon(s));
    }
  }, [setData]);

  const resetToDefault = useCallback(() => {
    setData(fromSkabelon(DEFAULT_SKABELON));
  }, [setData]);

  const toggleChip = useCallback((field: "stil_chips" | "undgaa_dette_chips", chip: string) => {
    setDataRaw((prev) => {
      const arr = prev[field];
      const next = arr.includes(chip) ? arr.filter(c => c !== chip) : [...arr, chip];
      const updated = { ...prev, [field]: next, skabelon_key: "custom" };
      save(projectId, updated);
      return updated;
    });
  }, [projectId]);

  const addCustomChips = useCallback((field: "stil_custom" | "undgaa_dette_custom", val: string) => {
    setDataRaw((prev) => {
      const existing = prev[field] ? prev[field].split(",").map(v => v.trim()).filter(Boolean) : [];
      const newVal = [...existing, ...val.split(",").map(v => v.trim()).filter(Boolean)].join(", ");
      const updated = { ...prev, [field]: newVal, skabelon_key: "custom" };
      save(projectId, updated);
      return updated;
    });
  }, [projectId]);

  const activeSkabelon = SKABELONER.find(s => s.key === data.skabelon_key) ?? null;
  const isSkabDinEgen = data.skabelon_key === "skab_din_egen" || data.skabelon_key === "custom";

  const fields = tb.fields as {
    hvad_vil_du_kommunikere: string;
    hvad_vil_du_kommunikere_help: string;
    hvem_er_din_maalgruppe: string;
    hvem_er_din_maalgruppe_help: string;
    problemer_du_loeser: string;
    problemer_du_loeser_help: string;
    stil: string;
    stil_help: string;
    undgaa_dette: string;
    undgaa_dette_help: string;
  };

  return (
    <div className="space-y-5">
      {/* ── Header row with reset ── */}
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

      {/* ── Skabeloner row ── */}
      <div>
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
          {SKABELONER.map((s) => {
            const active = activeSkabelon?.key === s.key && !isSkabDinEgen;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => applySkabelon(s)}
                className={cn(
                  "text-xs font-medium px-3 py-1.5 rounded-lg border transition-all",
                  active
                    ? "bg-brand text-brand-foreground border-brand shadow-sm"
                    : "bg-card border-border/60 text-foreground/70 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                )}
              >
                {s.name}
              </button>
            );
          })}
        </div>
        {!isSkabDinEgen && activeSkabelon && (
          <p className="text-[11px] text-muted-foreground mt-2">
            {tb.skabelonerHelper}
          </p>
        )}
      </div>

      {/* ── Fields ── */}
      <div className="space-y-5">
        {/* Field 1 */}
        <div>
          <label className="block text-sm font-semibold text-foreground mb-1">
            {fields.hvad_vil_du_kommunikere}
          </label>
          <p className="text-xs text-muted-foreground mb-2">{fields.hvad_vil_du_kommunikere_help}</p>
          <Textarea
            value={data.hvad_vil_du_kommunikere}
            onChange={(e) => setField("hvad_vil_du_kommunikere", e.target.value)}
            rows={5}
            placeholder={isSkabDinEgen ? fields.hvad_vil_du_kommunikere_help : undefined}
            className="text-sm resize-none bg-background border-border/60 focus-visible:ring-brand/20 focus-visible:border-brand/40 rounded-xl leading-relaxed"
          />
        </div>

        {/* Field 2 */}
        <div>
          <label className="block text-sm font-semibold text-foreground mb-1">
            {fields.hvem_er_din_maalgruppe}
          </label>
          <p className="text-xs text-muted-foreground mb-2">{fields.hvem_er_din_maalgruppe_help}</p>
          <Textarea
            value={data.hvem_er_din_maalgruppe}
            onChange={(e) => setField("hvem_er_din_maalgruppe", e.target.value)}
            rows={5}
            placeholder={isSkabDinEgen ? fields.hvem_er_din_maalgruppe_help : undefined}
            className="text-sm resize-none bg-background border-border/60 focus-visible:ring-brand/20 focus-visible:border-brand/40 rounded-xl leading-relaxed"
          />
        </div>

        {/* Field 3 */}
        <div>
          <label className="block text-sm font-semibold text-foreground mb-1">
            {fields.problemer_du_loeser}
          </label>
          <p className="text-xs text-muted-foreground mb-2">{fields.problemer_du_loeser_help}</p>
          <Textarea
            value={data.problemer_du_loeser}
            onChange={(e) => setField("problemer_du_loeser", e.target.value)}
            rows={5}
            placeholder={isSkabDinEgen ? fields.problemer_du_loeser_help : undefined}
            className="text-sm resize-none bg-background border-border/60 focus-visible:ring-brand/20 focus-visible:border-brand/40 rounded-xl leading-relaxed"
          />
        </div>

        {/* Field 4: Stil — chips + custom */}
        <div>
          <label className="block text-sm font-semibold text-foreground mb-1">
            {fields.stil}
          </label>
          <p className="text-xs text-muted-foreground mb-2.5">{fields.stil_help}</p>
          <ChipSelector
            chips={STIL_CHIPS}
            selected={data.stil_chips}
            customValue={data.stil_custom}
            onToggle={(chip) => toggleChip("stil_chips", chip)}
            onCustomChange={(val) => addCustomChips("stil_custom", val)}
            placeholder="Tilføj din egen stil…"
          />
        </div>

        {/* Field 5: Undgå dette — chips + custom */}
        <div>
          <label className="block text-sm font-semibold text-foreground mb-1">
            {fields.undgaa_dette}
          </label>
          <p className="text-xs text-muted-foreground mb-2.5">{fields.undgaa_dette_help}</p>
          <ChipSelector
            chips={UNDGAA_CHIPS}
            selected={data.undgaa_dette_chips}
            customValue={data.undgaa_dette_custom}
            onToggle={(chip) => toggleChip("undgaa_dette_chips", chip)}
            onCustomChange={(val) => addCustomChips("undgaa_dette_custom", val)}
            placeholder="Tilføj dit eget…"
          />
        </div>
      </div>
    </div>
  );
}
