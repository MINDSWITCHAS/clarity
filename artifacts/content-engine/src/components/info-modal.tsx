import { useState } from "react";
import { Info } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useI18n } from "@/i18n/use-i18n";

interface InfoModalProps {
  title: string;
  body: string;
  secondary?: string;
  className?: string;
}

export function InfoModal({ title, body, secondary, className }: InfoModalProps) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();

  return (
    <>
      {/*
        Info trigger button — single source of truth for all info icons in the app.

        Design rules:
        - No outer border on the button → avoids double-ring with Info SVG's own circle
        - Info icon is 16px (w-4 h-4) — large enough for the "i" to be clearly legible
        - Button is 20px (w-5 h-5) — comfortable click target around the icon
        - Soft brand blue at rest, full brand blue on hover + subtle bg highlight
        - No layout shift on hover (all changes are color/bg only)
        - cursor-pointer explicit, focus-visible ring for keyboard accessibility
      */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.infoModals.readMore}
        title={title}
        className={[
          "inline-flex items-center justify-center w-5 h-5 rounded-full shrink-0 cursor-pointer",
          "text-brand/45",
          "hover:text-brand hover:bg-brand/10",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1",
          "transition-colors duration-150",
          className ?? "",
        ].join(" ")}
      >
        <Info className="w-4 h-4" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm rounded-2xl p-0 overflow-hidden border-border/60 shadow-xl gap-0">
          <div className="px-5 pt-5 pb-4 border-b border-border/40 flex items-center gap-2.5 pr-10">
            <div className="w-7 h-7 rounded-xl bg-brand/10 flex items-center justify-center shrink-0">
              <Info className="w-3.5 h-3.5 text-brand" />
            </div>
            <DialogTitle className="text-sm font-semibold text-foreground leading-tight">
              {title}
            </DialogTitle>
          </div>

          <div className="px-5 py-4 space-y-3">
            <DialogDescription className="text-[13px] text-foreground/80 leading-relaxed">
              {body}
            </DialogDescription>
            {secondary && (
              <p className="text-[12px] text-muted-foreground leading-relaxed border-t border-border/30 pt-3">
                {secondary}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
