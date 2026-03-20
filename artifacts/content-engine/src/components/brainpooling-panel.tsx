import { useState, useCallback } from "react";
import { ChevronDown, ChevronUp, Brain } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/use-i18n";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface BrainpoolingData {
  hvad_vil_du_kommunikere: string;
  hvem_er_din_maalgruppe: string;
  problemer_du_loeser: string;
  stil: string;
  undgaa_dette: string;
}

const EMPTY: BrainpoolingData = {
  hvad_vil_du_kommunikere: "",
  hvem_er_din_maalgruppe: "",
  problemer_du_loeser: "",
  stil: "",
  undgaa_dette: "",
};

const LS_KEY = (projectId: number) => `ce-brainpooling-${projectId}`;

function load(projectId: number): BrainpoolingData {
  try {
    const raw = localStorage.getItem(LS_KEY(projectId));
    if (raw) return { ...EMPTY, ...JSON.parse(raw) };
  } catch {}
  return { ...EMPTY };
}

function save(projectId: number, data: BrainpoolingData) {
  try { localStorage.setItem(LS_KEY(projectId), JSON.stringify(data)); } catch {}
}

export function readBrainpooling(projectId: number): BrainpoolingData {
  return load(projectId);
}

export function brainpoolingAsContext(data: BrainpoolingData): string {
  const lines: string[] = [];
  if (data.hvad_vil_du_kommunikere.trim())
    lines.push(`Hvad vil du kommunikere: ${data.hvad_vil_du_kommunikere.trim()}`);
  if (data.hvem_er_din_maalgruppe.trim())
    lines.push(`Hvem er din målgruppe: ${data.hvem_er_din_maalgruppe.trim()}`);
  if (data.problemer_du_loeser.trim())
    lines.push(`Problemer du løser: ${data.problemer_du_loeser.trim()}`);
  if (data.stil.trim())
    lines.push(`Stil: ${data.stil.trim()}`);
  if (data.undgaa_dette.trim())
    lines.push(`Undgå dette: ${data.undgaa_dette.trim()}`);
  if (!lines.length) return "";
  return `[BRAINPOOLING KONTEKST]\n${lines.join("\n")}\n[/BRAINPOOLING KONTEKST]`;
}

interface BrainpoolingPanelProps {
  projectId: number;
}

export function BrainpoolingPanel({ projectId }: BrainpoolingPanelProps) {
  const { t } = useI18n();
  const tb = t.brainpooling;
  const [open, setOpen] = useState(false);
  const [data, setDataRaw] = useState<BrainpoolingData>(() => load(projectId));

  const setField = useCallback(<K extends keyof BrainpoolingData>(key: K, val: string) => {
    setDataRaw((prev) => {
      const next = { ...prev, [key]: val };
      save(projectId, next);
      return next;
    });
  }, [projectId]);

  const applySkabelon = useCallback((skabelon: BrainpoolingData) => {
    setDataRaw(skabelon);
    save(projectId, skabelon);
  }, [projectId]);

  const skabeloner = tb.skabeloner as Array<{ name: string } & BrainpoolingData>;
  const activeIdx = skabeloner.findIndex((s) =>
    s.hvad_vil_du_kommunikere === data.hvad_vil_du_kommunikere &&
    s.hvem_er_din_maalgruppe === data.hvem_er_din_maalgruppe &&
    s.problemer_du_loeser === data.problemer_du_loeser &&
    s.stil === data.stil &&
    s.undgaa_dette === data.undgaa_dette
  );

  const fields: { key: keyof BrainpoolingData; label: string }[] = [
    { key: "hvad_vil_du_kommunikere", label: tb.fields.hvad_vil_du_kommunikere },
    { key: "hvem_er_din_maalgruppe", label: tb.fields.hvem_er_din_maalgruppe },
    { key: "problemer_du_loeser", label: tb.fields.problemer_du_loeser },
    { key: "stil", label: tb.fields.stil },
    { key: "undgaa_dette", label: tb.fields.undgaa_dette },
  ];

  const filledCount = fields.filter((f) => data[f.key].trim().length > 0).length;

  return (
    <section className="rounded-xl border border-border/60 bg-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-brand/10 flex items-center justify-center shrink-0">
            <Brain className="w-3.5 h-3.5 text-brand" />
          </div>
          <span className="text-xs font-semibold text-foreground/80 uppercase tracking-widest">
            {tb.title}
          </span>
          {filledCount > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-brand/10 text-brand font-semibold border border-brand/20">
              {filledCount}/{fields.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground hidden sm:inline">
            {tb.helper}
          </span>
          {open
            ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
            : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          }
        </div>
      </button>

      {open && (
        <div className="border-t border-border/50 px-4 pb-5 pt-4 space-y-5">
          {/* Skabeloner */}
          <div>
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest mb-2">
              {tb.skabelonerLabel}
            </p>
            <p className="text-xs text-muted-foreground mb-3">{tb.skabelonerHelper}</p>
            <div className="flex flex-wrap gap-2">
              {skabeloner.map((s, i) => {
                const active = activeIdx === i;
                return (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => applySkabelon({
                      hvad_vil_du_kommunikere: s.hvad_vil_du_kommunikere,
                      hvem_er_din_maalgruppe: s.hvem_er_din_maalgruppe,
                      problemer_du_loeser: s.problemer_du_loeser,
                      stil: s.stil,
                      undgaa_dette: s.undgaa_dette,
                    })}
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
          </div>

          {/* Fields */}
          <div className="space-y-4">
            {fields.map((f) => (
              <div key={f.key}>
                <label className="block text-xs font-semibold text-foreground/80 mb-1.5">
                  {f.label}
                </label>
                <Textarea
                  value={data[f.key]}
                  onChange={(e) => setField(f.key, e.target.value)}
                  rows={2}
                  className="text-sm resize-none bg-background border-border/60 focus-visible:ring-brand/20 focus-visible:border-brand/40 rounded-lg leading-relaxed"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
