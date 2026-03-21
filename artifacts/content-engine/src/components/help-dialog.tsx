import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HelpCircle, Linkedin, Instagram, Globe, Presentation, Layout } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";

interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STEPS: Record<"en" | "dk", string[]> = {
  en: [
    "Select a brand from the sidebar",
    "Paste source text or transcript",
    "Choose content language and output types",
    "Click Generate Content",
    "Copy your results directly into Canva or your platform",
  ],
  dk: [
    "Vælg dit brand i menuen til venstre",
    "Indsæt kildetekst eller transcript",
    "Vælg sprog og outputtyper",
    "Klik på Generér indhold",
    "Kopiér direkte ind i Canva eller din platform",
  ],
};

const OUTPUTS: Record<"en" | "dk", { icon: React.ElementType; label: string }[]> = {
  en: [
    { icon: Linkedin, label: "LinkedIn posts" },
    { icon: Instagram, label: "Social content" },
    { icon: Presentation, label: "Presentation outlines" },
    { icon: Globe, label: "Website / blog text" },
    { icon: Layout, label: "Visual briefs for Canva" },
  ],
  dk: [
    { icon: Linkedin, label: "LinkedIn opslag" },
    { icon: Instagram, label: "SoMe content" },
    { icon: Presentation, label: "Præsentationer" },
    { icon: Globe, label: "Website / blog tekst" },
    { icon: Layout, label: "Visual briefs til Canva" },
  ],
};

const WHAT_IT_DOES: Record<"en" | "dk", string[]> = {
  en: [
    "Turns raw input (voice notes, transcripts, rough text) into structured content",
    "Generates content for the selected brand",
    "Helps you go from idea to ready-to-use content fast",
  ],
  dk: [
    "Omdanner rå input (stemmenotater, transcripts, tekst) til struktureret indhold",
    "Genererer indhold til det valgte brand",
    "Hjælper dig fra idé til færdigt indhold hurtigt",
  ],
};

const IMPORTANT: Record<"en" | "dk", string[]> = {
  en: [
    "This engine generates text, structure, and visual direction",
    "Canva (or similar) is used for final design",
  ],
  dk: [
    "Engine'en laver tekst, struktur og visuel retning",
    "Canva (eller lignende) bruges til design og grafik",
  ],
};

const LABELS: Record<"en" | "dk", Record<string, string>> = {
  en: {
    title: "How to use CLARITY",
    whatItDoes: "What it does",
    whatToUseFor: "What to use it for",
    howToUse: "How to use",
    important: "Important",
  },
  dk: {
    title: "Sådan bruger du CLARITY",
    whatItDoes: "Hvad engine'en gør",
    whatToUseFor: "Hvad du kan bruge den til",
    howToUse: "Sådan bruger du den",
    important: "Vigtigt",
  },
};

function SectionLabel({ text }: { text: string }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-2">
      {text}
    </p>
  );
}

export function HelpDialog({ open, onOpenChange }: HelpDialogProps) {
  const { locale } = useI18n();
  const lang: "en" | "dk" = locale === "da" ? "dk" : "en";
  const L = LABELS[lang];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border/40">
          <DialogTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="w-4 h-4 text-brand shrink-0" />
            {L.title}
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 py-5 overflow-y-auto max-h-[72vh] space-y-5">

          <div className="space-y-2">
            <SectionLabel text={L.whatItDoes} />
            <ul className="space-y-1.5">
              {WHAT_IT_DOES[lang].map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-foreground/75 leading-snug">
                  <span className="text-muted-foreground/40 shrink-0 mt-px">·</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <SectionLabel text={L.whatToUseFor} />
            <ul className="space-y-1.5">
              {OUTPUTS[lang].map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2 text-sm text-foreground/75">
                  <Icon className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <SectionLabel text={L.howToUse} />
            <ol className="space-y-1.5">
              {STEPS[lang].map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-foreground/75 leading-snug">
                  <span className="w-4 h-4 rounded-full bg-brand-muted text-brand text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl bg-muted/50 border border-border/50 px-4 py-3 space-y-2">
            <SectionLabel text={L.important} />
            <ul className="space-y-1.5">
              {IMPORTANT[lang].map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-foreground/75 leading-snug">
                  <span className="text-muted-foreground/40 shrink-0 mt-px">·</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}
