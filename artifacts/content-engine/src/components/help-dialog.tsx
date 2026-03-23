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

const STEPS_EN = [
  "Select a project",
  "Paste input or transcript",
  "Choose language",
  "Choose outputs",
  "Click Generate",
  "Copy into Canva or another design tool",
];

const STEPS_DK = [
  "Vælg projekt",
  "Indsæt input eller transcript",
  "Vælg sprog",
  "Vælg outputs",
  "Klik Generate",
  "Copy output over i Canva eller andet designværktøj",
];

const OUTPUTS = [
  { icon: Linkedin, label: "LinkedIn posts", labelDk: "LinkedIn opslag" },
  { icon: Instagram, label: "Social content", labelDk: "SoMe content" },
  { icon: Presentation, label: "Presentation outlines", labelDk: "Præsentationer" },
  { icon: Globe, label: "Website / blog text", labelDk: "Website / blog tekst" },
  { icon: Layout, label: "Visual briefs for Canva", labelDk: "Visual briefs til Canva" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
        {title}
      </p>
      {children}
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-foreground/75 leading-snug">
          <span className="text-muted-foreground/40 shrink-0 mt-px">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2.5 text-sm text-foreground/75 leading-snug">
          <span className="w-4 h-4 rounded-full bg-primary/10 text-primary text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
            {i + 1}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

function OutputList({ dk }: { dk: boolean }) {
  return (
    <ul className="space-y-1.5">
      {OUTPUTS.map(({ icon: Icon, label, labelDk }) => (
        <li key={label} className="flex items-center gap-2 text-sm text-foreground/75">
          <Icon className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
          <span>{dk ? labelDk : label}</span>
        </li>
      ))}
    </ul>
  );
}

function LangColumn({ lang }: { lang: "en" | "dk" }) {
  const dk = lang === "dk";
  return (
    <div className="flex-1 min-w-0 space-y-5">
      {/* Flag + label */}
      <div className="flex items-center gap-2">
        <span className="text-lg">{dk ? "🇩🇰" : "🇬🇧"}</span>
        <span className="text-sm font-bold">{dk ? "Dansk" : "English"}</span>
      </div>

      <Section title={dk ? "Hvad engine'en gør" : "What it does"}>
        <BulletList
          items={
            dk
              ? [
                  "Omdanner rå input (voice, noter, transcript) til struktureret content",
                  "Genererer content packs for det valgte projekt/brand",
                  "Hjælper dig fra idé til færdigt content hurtigt",
                ]
              : [
                  "Turns raw input (voice notes, transcripts, rough text) into structured content",
                  "Generates content packs for the selected brand/project",
                  "Helps you go from idea to ready-to-use content fast",
                ]
          }
        />
      </Section>

      <Section title={dk ? "Hvad du kan bruge den til" : "What to use it for"}>
        <OutputList dk={dk} />
      </Section>

      <Section title={dk ? "Sådan bruger du den" : "How to use"}>
        <NumberedList items={dk ? STEPS_DK : STEPS_EN} />
      </Section>

      <div className="rounded-xl bg-muted/50 border border-border/50 px-3.5 py-3 space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
          {dk ? "Vigtigt" : "Important"}
        </p>
        <BulletList
          items={
            dk
              ? [
                  "Engine'en laver tekst, struktur og visuel retning",
                  "Canva (eller lignende) bruges til design og grafik",
                ]
              : [
                  "This engine generates text, structure, and visual direction",
                  "Canva (or similar) is used for final design",
                ]
          }
        />
      </div>
    </div>
  );
}

export function HelpDialog({ open, onOpenChange }: HelpDialogProps) {
  const { t } = useI18n();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border/40 bg-muted/20">
          <DialogTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="w-4 h-4 text-primary shrink-0" />
            {t.sidebar.howToUse}
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 py-5 flex gap-8 overflow-y-auto max-h-[85vh]">
          <LangColumn lang="en" />

          {/* Divider */}
          <div className="w-px bg-border/50 shrink-0 self-stretch" />

          <LangColumn lang="dk" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
