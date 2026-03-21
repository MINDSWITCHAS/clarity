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

function SectionLabel({ text }: { text: string }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-2">
      {text}
    </p>
  );
}

export function HelpDialog({ open, onOpenChange }: HelpDialogProps) {
  const { t } = useI18n();
  const h = t.help;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border/40">
          <DialogTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="w-4 h-4 text-brand shrink-0" />
            {h.title}
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 py-5 overflow-y-auto max-h-[72vh] space-y-5">

          <div className="space-y-2">
            <SectionLabel text={h.labels.whatItDoes} />
            <ul className="space-y-1.5">
              {(h.whatItDoes as readonly string[]).map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-foreground/75 leading-snug">
                  <span className="text-muted-foreground/40 shrink-0 mt-px">·</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <SectionLabel text={h.labels.whatToUseFor} />
            <ul className="space-y-1.5">
              {(h.outputLabels as readonly string[]).map((label, i) => {
                const Icon = OUTPUT_ICONS[i] ?? Globe;
                return (
                  <li key={label} className="flex items-center gap-2 text-sm text-foreground/75">
                    <Icon className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
                    <span>{label}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-2">
            <SectionLabel text={h.labels.howToUse} />
            <ol className="space-y-1.5">
              {(h.steps as readonly string[]).map((item, i) => (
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
            <SectionLabel text={h.labels.important} />
            <ul className="space-y-1.5">
              {(h.important as readonly string[]).map((item) => (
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
