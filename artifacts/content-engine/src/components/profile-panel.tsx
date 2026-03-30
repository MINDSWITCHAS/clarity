import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  User,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/use-i18n";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ProfilePanelProps {
  open: boolean;
  onClose: () => void;
}

function Section({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-muted/20 p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
        <h3 className="text-[13px] font-semibold">{label}</h3>
      </div>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/30 last:border-0">
      <span className="text-[11px] text-muted-foreground font-medium">
        {label}
      </span>
      <span className="text-[13px] font-medium text-foreground">{value}</span>
    </div>
  );
}

export function ProfilePanel({ open, onClose }: ProfilePanelProps) {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const tp = t.profile;

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const memberSince = new Date(user.createdAt ?? Date.now()).toLocaleDateString(
    locale === "da" ? "da-DK" : "en-GB",
    { year: "numeric", month: "long" },
  );

  const tierLabel = () => {
    switch (user.tier) {
      case "pro":
        return tp.tierLabels.pro;
      case "promo":
        return tp.tierLabels.promo;
      case "trial":
        return tp.tierLabels.trial;
      case "limited":
        return tp.tierLabels.limited;
      default:
        return tp.tierLabels.locked;
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!currentPassword || !newPassword) {
      setError(tp.errors.fillBothFields);
      return;
    }
    if (newPassword.length < 8) {
      setError(tp.errors.passwordTooShort);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        const errorMap: Record<string, string> = {
          MISSING_CURRENT_PASSWORD: tp.errors.fillBothFields,
          PASSWORD_TOO_SHORT: tp.errors.passwordTooShort,
          USER_NOT_FOUND: tp.errors.general,
          INVALID_CURRENT_PASSWORD: tp.errors.invalidCurrentPassword,
        };
        setError(errorMap[data.error ?? ""] ?? tp.errors.general);
        return;
      }
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setTimeout(() => setSuccess(false), 4000);
    } catch {
      setError(tp.errors.connection);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 bg-card rounded-2xl border border-border/60 shadow-xl w-full sm:max-w-[800px] overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-border/50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <User className="w-[18px] h-[18px] text-muted-foreground" />
                <h2 className="text-base font-bold">{tp.title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 max-h-[72vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Section icon={Mail} label={tp.accountInfo}>
                  <div className="bg-muted/40 rounded-xl px-4 py-1">
                    <InfoRow label={tp.email} value={user.email} />
                    <InfoRow label={tp.memberSince} value={memberSince} />
                    <InfoRow label={tp.plan} value={tierLabel()} />
                    <InfoRow
                      label={tp.generationsUsed}
                      value={String(user.generationsUsed ?? 0)}
                    />
                  </div>
                </Section>

                <Section icon={KeyRound} label={tp.changePassword}>
                  <form onSubmit={handleChangePassword} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {tp.currentPassword}
                      </Label>
                      <div className="relative">
                        <Input
                          type={showCurrent ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          autoComplete="current-password"
                          className="h-9 pr-9 text-sm"
                          placeholder={tp.currentPasswordPlaceholder}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrent((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                        >
                          {showCurrent ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {tp.newPassword}
                      </Label>
                      <div className="relative">
                        <Input
                          type={showNew ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          autoComplete="new-password"
                          className="h-9 pr-9 text-sm"
                          placeholder={tp.newPasswordPlaceholder}
                          minLength={8}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNew((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                        >
                          {showNew ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/8 rounded-lg px-3 py-2.5">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </div>
                    )}

                    {success && (
                      <div className="flex items-center gap-2 text-sm text-green-700 bg-green-500/10 rounded-lg px-3 py-2.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{tp.passwordUpdated}</span>
                      </div>
                    )}

                    <Button
                      type="submit"
                      size="sm"
                      disabled={saving}
                      className="w-full h-9 font-semibold"
                    >
                      {saving ? tp.saving : tp.savePassword}
                    </Button>
                  </form>
                </Section>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
