import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { X, Shield, Database, Download, Trash2, UserX, ChevronRight, Scale, Pencil, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";
import { useAuth } from "@/hooks/use-auth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface PrivacyPanelProps {
  open: boolean;
  onClose: () => void;
}

type DeleteState = "idle" | "deleting" | "done";

export function PrivacyPanel({ open, onClose }: PrivacyPanelProps) {
  const { t, locale } = useI18n();
  const tp = t.privacy;
  const { user, logout, refreshUsage } = useAuth();
  const queryClient = useQueryClient();

  const [confirmDeleteData, setConfirmDeleteData] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deleteDataState, setDeleteDataState] = useState<DeleteState>("idle");
  const [deleteAccountState, setDeleteAccountState] = useState<DeleteState>("idle");

  const [editingEmail, setEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  const handleStartEditEmail = () => {
    setEmailInput(user.email);
    setEmailError(null);
    setEmailSuccess(false);
    setEditingEmail(true);
    setTimeout(() => emailInputRef.current?.focus(), 60);
  };

  const handleSaveEmail = async () => {
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError(tp.editEmailInvalid);
      return;
    }
    setEmailSaving(true);
    setEmailError(null);
    try {
      const res = await fetch("/api/account/email", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (!res.ok) {
        if (res.status === 409) setEmailError(tp.editEmailInUse);
        else setEmailError(data.error ?? tp.editEmailInvalid);
        return;
      }
      await refreshUsage();
      setEditingEmail(false);
      setEmailSuccess(true);
      setTimeout(() => setEmailSuccess(false), 3000);
    } catch {
      setEmailError(tp.editEmailInvalid);
    } finally {
      setEmailSaving(false);
    }
  };

  const memberSince = new Date(user.createdAt ?? Date.now()).toLocaleDateString(locale === "da" ? "da-DK" : "en-US", {
    year: "numeric",
    month: "long",
  });

  const handleDeleteData = async () => {
    setDeleteDataState("deleting");
    try {
      await fetch("/api/account/data", { method: "DELETE", credentials: "include" });
      setDeleteDataState("done");
      queryClient.invalidateQueries();
      setTimeout(() => setDeleteDataState("idle"), 3500);
    } catch {
      setDeleteDataState("idle");
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteAccountState("deleting");
    try {
      await fetch("/api/account", { method: "DELETE", credentials: "include" });
      setDeleteAccountState("done");
      setTimeout(() => { logout(); }, 2000);
    } catch {
      setDeleteAccountState("idle");
    }
  };

  return (
    <>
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
                  <Shield className="w-[18px] h-[18px] text-muted-foreground" />
                  <h2 className="text-base font-bold">{tp.title}</h2>
                  <span className="text-[11px] text-muted-foreground/60 ml-1">{tp.tagline}</span>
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

                  <div className="space-y-5">
                    <Section icon={Database} label={tp.myData} desc={tp.myDataDesc}>
                      <div className="space-y-3 mt-3">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-[11px] text-muted-foreground/60 font-medium">{tp.email}</span>
                            {!editingEmail && (
                              <button
                                type="button"
                                onClick={handleStartEditEmail}
                                className="flex items-center gap-1 text-[11px] font-medium text-brand/70 hover:text-brand transition-colors"
                              >
                                <Pencil className="w-3 h-3" />
                                {tp.editEmail}
                              </button>
                            )}
                          </div>

                          {editingEmail ? (
                            <div className="space-y-2">
                              <input
                                ref={emailInputRef}
                                type="email"
                                value={emailInput}
                                onChange={(e) => { setEmailInput(e.target.value); setEmailError(null); }}
                                onKeyDown={(e) => { if (e.key === "Enter") handleSaveEmail(); if (e.key === "Escape") setEditingEmail(false); }}
                                placeholder={tp.editEmailPlaceholder}
                                className={cn(
                                  "w-full text-sm px-3 py-2 rounded-xl border bg-background",
                                  "placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 transition-all",
                                  emailError
                                    ? "border-destructive/50 focus:ring-destructive/20"
                                    : "border-border/60 focus:ring-brand/25 focus:border-brand/50"
                                )}
                              />
                              {emailError && <p className="text-[11px] text-destructive">{emailError}</p>}
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={handleSaveEmail}
                                  disabled={emailSaving}
                                  className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-brand text-brand-foreground hover:bg-brand/90 transition-colors disabled:opacity-60"
                                >
                                  <Check className="w-3 h-3" />
                                  {emailSaving ? tp.editEmailSaving : tp.editEmailSave}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setEditingEmail(false); setEmailError(null); }}
                                  disabled={emailSaving}
                                  className="text-xs font-medium px-3 py-1.5 rounded-lg border border-border/60 text-muted-foreground hover:bg-muted/50 transition-colors"
                                >
                                  {tp.editEmailCancel}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] text-foreground/80 font-medium truncate">{user.email}</span>
                              {emailSuccess && (
                                <AnimatePresence>
                                  <motion.span
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1 shrink-0"
                                  >
                                    <Check className="w-3 h-3" />
                                    {tp.editEmailSuccess}
                                  </motion.span>
                                </AnimatePresence>
                              )}
                            </div>
                          )}
                        </div>
                        <DataRow label={tp.memberSince} value={memberSince} />
                      </div>
                    </Section>

                    <Section icon={Scale} label={tp.gdpr.title} desc={tp.gdpr.desc}>
                      <ul className="mt-3 space-y-1.5">
                        {tp.gdpr.rights.map((right, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-[11px] text-foreground/70 leading-snug">
                            <span className="text-brand mt-0.5 shrink-0">·</span>
                            <span>{right}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 pt-3 border-t border-border/30 space-y-1.5">
                        <DataRow label={tp.gdpr.controller} value={tp.gdpr.controllerName} />
                        <DataRow label={tp.gdpr.cvr} value={tp.gdpr.cvrNumber} />
                        <DataRow label={tp.gdpr.contact} value={tp.gdpr.contactEmail} />
                      </div>
                      <p className="text-[10px] text-muted-foreground/50 mt-2 leading-relaxed">{tp.gdpr.requestNote}</p>
                    </Section>
                  </div>

                  <div className="space-y-5">
                    <Section icon={Download} label={tp.exportData} desc={tp.exportDataDesc}>
                      <a
                        href={`mailto:support@clarity.app?subject=${encodeURIComponent("Anmod om dataeksport / Request data export")}`}
                        className={cn(
                          "mt-3 w-full flex items-center justify-between px-3.5 py-2.5",
                          "rounded-xl border border-border/60 bg-muted/30 hover:bg-muted/60 transition-colors",
                          "text-sm font-medium text-foreground/80"
                        )}
                      >
                        <span>{tp.exportBtn}</span>
                        <ChevronRight className="w-4 h-4 text-muted-foreground/50" />
                      </a>
                      <p className="text-[11px] text-muted-foreground/50 mt-2 leading-relaxed">{tp.exportNote}</p>
                    </Section>

                    <Section icon={Trash2} label={tp.deleteData} desc={tp.deleteDataDesc} destructive>
                      {deleteDataState === "done" ? (
                        <p className="mt-3 text-xs font-medium text-emerald-600">{tp.deleteDataSuccess}</p>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-3 w-full border-destructive/30 text-destructive hover:bg-destructive/5 hover:border-destructive/60 transition-all"
                          onClick={() => setConfirmDeleteData(true)}
                          disabled={deleteDataState === "deleting"}
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-2" />
                          {deleteDataState === "deleting" ? tp.deleting : tp.deleteDataBtn}
                        </Button>
                      )}
                    </Section>

                    <Section icon={UserX} label={tp.deleteAccount} desc={tp.deleteAccountDesc} destructive>
                      {deleteAccountState === "done" ? (
                        <p className="mt-3 text-xs font-medium text-emerald-600">{tp.deleteAccountSuccess}</p>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-3 w-full border-destructive/40 text-destructive hover:bg-destructive/8 hover:border-destructive transition-all"
                          onClick={() => setConfirmDeleteAccount(true)}
                          disabled={deleteAccountState === "deleting"}
                        >
                          <UserX className="w-3.5 h-3.5 mr-2" />
                          {deleteAccountState === "deleting" ? tp.deleting : tp.deleteAccountBtn}
                        </Button>
                      )}
                    </Section>
                  </div>

                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AlertDialog open={confirmDeleteData} onOpenChange={setConfirmDeleteData}>
        <AlertDialogContent className="rounded-2xl max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{tp.deleteDataConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{tp.deleteDataConfirmText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tp.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={() => { setConfirmDeleteData(false); handleDeleteData(); }}
            >
              {tp.deleteDataConfirmCta}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDeleteAccount} onOpenChange={setConfirmDeleteAccount}>
        <AlertDialogContent className="rounded-2xl max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{tp.deleteAccountConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{tp.deleteAccountConfirmText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tp.cancel}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={() => { setConfirmDeleteAccount(false); handleDeleteAccount(); }}
            >
              {tp.deleteAccountConfirmCta}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Section({
  icon: Icon,
  label,
  desc,
  destructive = false,
  children,
}: {
  icon: React.ElementType;
  label: string;
  desc: string;
  destructive?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn(
      "rounded-xl border p-5",
      destructive
        ? "border-destructive/15 bg-destructive/[0.025]"
        : "border-border/50 bg-muted/20"
    )}>
      <div className="flex items-start gap-2.5">
        <div className={cn(
          "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
          destructive ? "bg-destructive/10" : "bg-muted"
        )}>
          <Icon className={cn("w-3.5 h-3.5", destructive ? "text-destructive/70" : "text-muted-foreground")} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn("text-[13px] font-semibold", destructive ? "text-destructive/90" : "text-foreground")}>
            {label}
          </p>
          <p className="text-[11px] text-muted-foreground/70 mt-0.5 leading-relaxed">{desc}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] text-muted-foreground/60 font-medium">{label}</span>
      <span className="text-[12px] text-foreground/80 font-medium truncate max-w-[180px]">{value}</span>
    </div>
  );
}
