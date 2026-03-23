import { CheckCircle2, AlertCircle } from "lucide-react";
import type { AutosaveStatus } from "@/hooks/use-autosave";

function AnimatedDots() {
  return (
    <span className="inline-flex items-center gap-[2px] ml-[2px]">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="inline-block w-[3px] h-[3px] rounded-full bg-current"
          style={{
            animation: "dotPulse 1.2s ease-in-out infinite",
            animationDelay: `${i * 220}ms`,
          }}
        />
      ))}
    </span>
  );
}

interface AutosaveBadgeProps {
  status: AutosaveStatus | "saved" | "saving";
  savedLabel: string;
  savingLabel: string;
  errorLabel?: string;
  className?: string;
}

export function AutosaveBadge({
  status,
  savedLabel,
  savingLabel,
  errorLabel = "Fejl ved gemning",
  className = "",
}: AutosaveBadgeProps) {
  const isSaving = status === "typing" || status === "saving";
  const isError = status === "error";
  const prefix = savingLabel.replace(/[.…\s]+$/, "");

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-medium shrink-0 ${className}`}
    >
      {isSaving ? (
        <span className="text-muted-foreground/70 inline-flex items-center">
          {prefix}
          <AnimatedDots />
        </span>
      ) : isError ? (
        <>
          <AlertCircle className="w-3 h-3 text-destructive shrink-0" />
          <span className="text-destructive">{errorLabel}</span>
        </>
      ) : (
        <>
          <CheckCircle2 className="w-3 h-3 text-green-500/80 shrink-0" />
          <span className="text-green-600/80">{savedLabel}</span>
        </>
      )}
    </span>
  );
}
