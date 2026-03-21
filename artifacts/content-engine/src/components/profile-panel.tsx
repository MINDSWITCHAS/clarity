import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, User, KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, Mail, CalendarDays, Zap, Crown } from "lucide-react";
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

function Section({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-4 h-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">{label}</h3>
      </div>
      {children}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
      <span className="text-[11px] text-muted-foreground font-medium">{label}</span>
      <span className="text-[13px] font-medium text-foreground">{value}</span>
    </div>
  );
}

export function ProfilePanel({ open, onClose }: ProfilePanelProps) {
  const { user } = useAuth();
  const { locale } = useI18n();
  const da = locale === "da";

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
    { year: "numeric", month: "long" }
  );

  const tierLabel = () => {
    switch (user.tier) {
      case "pro": return da ? "Pro — aktiv" : "Pro — active";
      case "promo": return da ? "Promo — ulåst" : "Promo — unlocked";
      case "trial": return da ? "Prøveperiode" : "Trial";
      case "limited": return da ? "Begrænset" : "Limited";
      default: return da ? "Låst" : "Locked";
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!currentPassword || !newPassword) {
      setError(da ? "Udfyld begge felter." : "Please fill in both fields.");
      return;
    }
    if (newPassword.length < 8) {
      setError(da ? "Ny adgangskode skal være mindst 8 tegn." : "New password must be at least 8 characters.");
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
      const data = await res.json() as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error ?? (da ? "Noget gik galt." : "Something went wrong."));
        return;
      }
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setTimeout(() => setSuccess(false), 4000);
    } catch {
      setError(da ? "Forbindelsesfejl. Prøv igen." : "Connection error. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="fixed left-56 top-0 bottom-0 z-50 w-[52rem] bg-card border-r border-border shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-bold">{da ? "Min konto" : "My account"}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 p-6">
              <div className="grid grid-cols-2 gap-6 h-full">

                {/* LEFT: Account info */}
                <Section icon={Mail} label={da ? "Kontooplysninger" : "Account info"}>
                  <div className="bg-muted/40 rounded-xl px-4 py-1">
                    <InfoRow label={da ? "Email" : "Email"} value={user.email} />
                    <InfoRow label={da ? "Medlem siden" : "Member since"} value={memberSince} />
                    <InfoRow label={da ? "Plan" : "Plan"} value={tierLabel()} />
                    <InfoRow
                      label={da ? "Genereringer brugt" : "Generations used"}
                      value={String(user.generationsUsed ?? 0)}
                    />
                  </div>
                </Section>

                {/* RIGHT: Change password */}
                <Section icon={KeyRound} label={da ? "Skift adgangskode" : "Change password"}>
                  <form onSubmit={handleChangePassword} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {da ? "Nuværende adgangskode" : "Current password"}
                      </Label>
                      <div className="relative">
                        <Input
                          type={showCurrent ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          autoComplete="current-password"
                          className="h-9 pr-9 text-sm"
                          placeholder={da ? "Din nuværende kode" : "Your current password"}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrent((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                        >
                          {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {da ? "Ny adgangskode" : "New password"}
                      </Label>
                      <div className="relative">
                        <Input
                          type={showNew ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          autoComplete="new-password"
                          className="h-9 pr-9 text-sm"
                          placeholder={da ? "Mindst 8 tegn" : "At least 8 characters"}
                          minLength={8}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNew((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                        >
                          {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
                        <span>{da ? "Adgangskoden er opdateret." : "Password updated successfully."}</span>
                      </div>
                    )}

                    <Button
                      type="submit"
                      size="sm"
                      disabled={saving}
                      className="w-full h-9 font-semibold"
                    >
                      {saving
                        ? (da ? "Gemmer…" : "Saving…")
                        : (da ? "Gem ny adgangskode" : "Save new password")}
                    </Button>
                  </form>
                </Section>

              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
