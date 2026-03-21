import { useState } from "react";
import { Check, Tag, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/use-i18n";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type PromoState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; type: string; discount: number; unlocked: boolean; bonusGenerations: number }
  | { status: "error"; message: string };

const ERROR_MAP: Record<string, keyof typeof import("@/i18n/translations").translations.en.promo> = {
  INVALID_CODE: "invalid",
  EXPIRED_CODE: "expired",
  MAX_USES_REACHED: "maxUsed",
  INACTIVE_CODE: "inactive",
  ALREADY_APPLIED: "alreadyApplied",
};

interface PromoCodeInputProps {
  onSuccess?: (discount: number, unlocked: boolean) => void;
  existingCode?: string | null;
  existingDiscount?: number;
  existingUnlocked?: boolean;
  existingBonusGenerations?: number;
  baseUrl?: string;
}

export function PromoCodeInput({
  onSuccess,
  existingCode,
  existingDiscount = 0,
  existingUnlocked = false,
  existingBonusGenerations = 0,
  baseUrl = "",
}: PromoCodeInputProps) {
  const { t } = useI18n();
  const tp = t.promo;
  const [code, setCode] = useState("");
  const [state, setState] = useState<PromoState>({ status: "idle" });

  if (existingCode) {
    const existingLabel = existingUnlocked
      ? tp.alreadyUnlocked
      : existingBonusGenerations > 0
      ? tp.validEarlyAccess
      : tp.alreadyActive.replace("{discount}", String(existingDiscount));
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-success-muted border border-success-border rounded-lg">
        <div className="w-5 h-5 rounded-full bg-success-muted border border-success-border flex items-center justify-center shrink-0">
          <Check className="w-3 h-3 text-success" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-success uppercase tracking-wider">{existingCode}</p>
          <p className="text-[11px] text-success/80">{existingLabel}</p>
        </div>
      </div>
    );
  }

  const handleApply = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setState({ status: "loading" });
    try {
      const url = baseUrl ? `${baseUrl}api/promo/apply` : "/api/promo/apply";
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) {
        const key = ERROR_MAP[data.error] ?? "invalid";
        setState({ status: "error", message: tp[key] as string });
        return;
      }
      setState({
        status: "success",
        type: data.type ?? "discount",
        discount: data.discount ?? 0,
        unlocked: data.unlocked ?? false,
        bonusGenerations: data.bonusGenerations ?? 0,
      });
      onSuccess?.(data.discount ?? 0, data.unlocked ?? false);
    } catch {
      setState({ status: "error", message: tp.invalid });
    }
  };

  function getSuccessMessage(s: Extract<PromoState, { status: "success" }>): string {
    if (s.type === "earlyaccess" || s.type === "limited100") return tp.validEarlyAccess;
    if (s.type === "pro30") return tp.validPro30;
    if (s.unlocked) return tp.valid100;
    return tp.validDiscount.replace("{discount}", String(s.discount));
  }

  const isLoading = state.status === "loading";

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
        {tp.title}
      </p>

      {state.status === "success" ? (
        <div className="flex items-center gap-2 px-3 py-2 bg-success-muted border border-success-border rounded-lg">
          <div className="w-5 h-5 rounded-full bg-success-muted border border-success-border flex items-center justify-center shrink-0">
            <Check className="w-3 h-3 text-success" />
          </div>
          <p className="text-[12px] font-semibold text-success">
            {getSuccessMessage(state)}
          </p>
        </div>
      ) : (
        <div className="flex gap-1.5">
          <div className="relative flex-1">
            <Tag className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50" />
            <Input
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (state.status === "error") setState({ status: "idle" });
              }}
              onKeyDown={(e) => e.key === "Enter" && handleApply()}
              placeholder={tp.placeholder}
              disabled={isLoading}
              className={cn(
                "pl-8 h-8 text-xs font-mono tracking-wider",
                state.status === "error" && "border-red-300 focus-visible:ring-red-300"
              )}
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleApply}
            disabled={isLoading || !code.trim()}
            className="h-8 text-xs shrink-0"
          >
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : tp.apply}
          </Button>
        </div>
      )}

      {state.status === "error" && (
        <div className="flex items-center gap-1.5 text-[11px] text-red-600">
          <AlertCircle className="w-3 h-3 shrink-0" />
          {state.message}
        </div>
      )}
    </div>
  );
}
