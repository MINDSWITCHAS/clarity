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

const OUTPUT_ICONS = [Linkedin, Instagram, Presentation, Globe, Layout];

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

function BulletList({ items }: { items: readonly string[] }) {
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

function NumberedList({ items }: { items: readonly string[] }) {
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

function OutputList({ outputs }: { outputs: readonly string[] }) {
  return (
    <ul className="space-y-1.5">
      {outputs.map((label, i) => {
        const Icon = OUTPUT_ICONS[i] ?? Globe;
        return (
          <li key={i} className="flex items-center gap-2 text-sm text-foreground/75">
            <Icon className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
            <span>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}

function LangColumn({ lang }: { lang: "en" | "da" }) {
  const { t: tEn } = useI18n("en");
  const { t: tDa } = useI18n("da");
  const hd = lang === "da" ? tDa.helpDialog : tEn.helpDialog;
  const dk = lang === "da";

  return (
    <div className="flex-1 min-w-0 space-y-5">
      <div className="flex items-center gap-2">
        <span className="text-lg">{dk ? "🇩🇰" : "🇬🇧"}</span>
        <span className="text-sm font-bold">{hd.langLabel}</span>
      </div>

      <Section title={hd.whatItDoes}>
        <BulletList items={hd.whatItDoesItems} />
      </Section>

      <Section title={hd.useItFor}>
        <OutputList outputs={hd.outputs} />
      </Section>

      <Section title={hd.howTo}>
        <NumberedList items={hd.steps} />
      </Section>

      <div className="rounded-xl bg-muted/50 border border-border/50 px-3.5 py-3 space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
          {hd.important}
        </p>
        <BulletList items={hd.importantItems} />
      </div>
    </div>
  );
}

export function HelpDialog({ open, onOpenChange }: HelpDialogProps) {
  const { t } = useI18n();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl rounded-2xl p-0 overflow-hidden gap-0 max-h-[90vh]">
        <DialogHeader className="px-4 sm:px-6 pt-5 pb-4 border-b border-border/40 bg-muted/20">
          <DialogTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="w-4 h-4 text-primary shrink-0" />
            {t.sidebar.howToUse}
          </DialogTitle>
        </DialogHeader>

        <div className="px-4 sm:px-6 py-5 flex flex-col sm:flex-row gap-6 sm:gap-8 overflow-y-auto max-h-[85vh]">
          <LangColumn lang="en" />

          <div className="hidden sm:block w-px bg-border/50 shrink-0 self-stretch" />
          <div className="sm:hidden h-px bg-border/50 w-full" />

          <LangColumn lang="da" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
