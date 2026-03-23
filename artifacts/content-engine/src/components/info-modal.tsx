import { useState } from "react";
import { Info } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface InfoModalProps {
  title: string;
  body: string;
  secondary?: string;
  className?: string;
}

export function InfoModal({ title, body, secondary, className }: InfoModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={title}
        className={[
          "inline-flex items-center justify-center w-4 h-4 rounded-full",
          "border border-muted-foreground/30 text-muted-foreground/60",
          "hover:border-brand/50 hover:text-brand hover:bg-brand/6",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30",
          "transition-all shrink-0",
          className ?? "",
        ].join(" ")}
      >
        <Info className="w-2.5 h-2.5" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm rounded-2xl p-0 overflow-hidden border-border/60 shadow-xl gap-0">
          {/* Header */}
          <div className="px-5 pt-5 pb-4 border-b border-border/40 flex items-center gap-2.5 pr-10">
            <div className="w-7 h-7 rounded-xl bg-brand/10 flex items-center justify-center shrink-0">
              <Info className="w-3.5 h-3.5 text-brand" />
            </div>
            <DialogTitle className="text-sm font-semibold text-foreground leading-tight">
              {title}
            </DialogTitle>
          </div>

          {/* Body */}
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
