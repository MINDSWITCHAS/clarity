import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";

interface InfoModalProps {
  title: string;
  body: string;
  secondary?: string;
  className?: string;
}

function renderBody(body: string) {
  const lines = body.split("\n");
  const nodes: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];
  let k = 0;

  const flushBullets = () => {
    if (!bulletBuffer.length) return;
    nodes.push(
      <ul key={`ul-${k++}`} className="space-y-1.5 ml-0.5 mt-0.5">
        {bulletBuffer.map((b, i) => (
          <li key={i} className="flex items-start gap-2 text-[13px] text-foreground/75 leading-relaxed">
            <span className="mt-[6px] w-1.5 h-1.5 rounded-full bg-brand/60 shrink-0" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  for (const line of lines) {
    if (line === "") {
      flushBullets();
      continue;
    }
    if (line.startsWith("- ")) {
      bulletBuffer.push(line.slice(2));
    } else if (line.endsWith(":") && line.length < 40) {
      flushBullets();
      nodes.push(
        <p key={k++} className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/55 pt-1">
          {line}
        </p>
      );
    } else {
      flushBullets();
      nodes.push(
        <p key={k++} className="text-[13px] text-foreground/75 leading-relaxed">
          {line}
        </p>
      );
    }
  }
  flushBullets();
  return nodes;
}

export function InfoModal({ title, body, secondary, className }: InfoModalProps) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={t.infoModals.readMore}
        title={title}
        className={[
          "inline-flex items-center justify-center w-[18px] h-[18px] rounded-full shrink-0 cursor-pointer select-none",
          "border-[1.5px] border-foreground/30 text-foreground/45",
          "hover:border-brand hover:text-brand hover:bg-brand/5",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1",
          "transition-all duration-150 text-[10px] font-bold leading-none",
          className ?? "",
        ].join(" ")}
      >
        i
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPortal>
          {/* Lighter overlay (bg-black/40) — avoids stacking two full-opacity backdrops
              when InfoModal is opened inside ProjectDialog or another dialog */}
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-[480px] p-0 overflow-hidden bg-card border border-border/60 shadow-xl rounded-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]">
            <div className="px-6 pt-5 pb-4 border-b border-border/40 flex items-center justify-between gap-4">
              <DialogTitle className="text-[15px] font-bold text-foreground leading-tight">
                {title}
              </DialogTitle>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-2.5">
              {renderBody(body)}
              {secondary && (
                <p className="text-[12px] text-muted-foreground leading-relaxed border-t border-border/30 pt-3 mt-1">
                  {secondary}
                </p>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPortal>
      </Dialog>
    </>
  );
}
