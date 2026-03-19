import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type RoleKey = "recruiter" | "consultant" | "coach" | "founder" | "webshop" | "other";

export interface RolePrefills {
  purpose: string;
  toneOfVoice: string;
  audience: string;
  brandGuidelines: string;
  ctaStyle: string;
  inputPlaceholder: string;
}

export const ROLE_PREFILLS: Record<RoleKey, RolePrefills> = {
  recruiter: {
    purpose: "Attract top talent and build a strong employer brand",
    toneOfVoice: "Professional, direct, and human — focused on honesty and real opportunity",
    audience: "Qualified candidates, passive job-seekers, and industry professionals",
    brandGuidelines: "No empty promises. Be specific about culture, role, and growth. Avoid corporate jargon.",
    ctaStyle: "End with a clear, specific invitation — DM to apply, link in bio, or 'learn more below'",
    inputPlaceholder: "Paste a job description, candidate brief, or hiring update…",
  },
  consultant: {
    purpose: "Share thought leadership and attract new clients through expert positioning",
    toneOfVoice: "Authoritative, insightful, and sharp — writes like a trusted senior advisor",
    audience: "Business leaders, founders, and decision-makers at mid-size companies",
    brandGuidelines: "No buzzwords. Be specific. Lead with insight, not services. Never sound like an agency.",
    ctaStyle: "Close with a low-friction invitation — 'If this sounds familiar, let's talk' or a thought-provoking observation",
    inputPlaceholder: "Paste case study notes, project insights, or client feedback…",
  },
  coach: {
    purpose: "Inspire growth and build an engaged following through personal brand content",
    toneOfVoice: "Empowering, warm, and direct — authentic and accessible without being fluffy",
    audience: "Ambitious professionals and entrepreneurs looking to grow personally and professionally",
    brandGuidelines: "No generic positivity. Real stories and specific lessons. Avoid filler motivation.",
    ctaStyle: "End with a reflection question or direct invitation to connect, comment, or book a call",
    inputPlaceholder: "Paste session notes, key frameworks, client wins, or content ideas…",
  },
  founder: {
    purpose: "Build authority, document the journey, and attract investors, customers, and talent",
    toneOfVoice: "Visionary, authentic, and confident — transparent about challenges, clear about direction",
    audience: "Investors, potential customers, early adopters, and future team members",
    brandGuidelines: "No vanity metrics. Share real progress and real setbacks. Avoid startup clichés.",
    ctaStyle: "Close with what you are building toward or what you need — specific, honest, and forward-looking",
    inputPlaceholder: "Paste your announcement, company update, pitch notes, or founder reflection…",
  },
  webshop: {
    purpose: "Drive traffic and convert browsers into buyers through product-focused content",
    toneOfVoice: "Friendly, persuasive, and clear — product-led with genuine enthusiasm",
    audience: "Online shoppers, social media followers, and customers in your niche",
    brandGuidelines: "Lead with benefits, not features. Concrete language. Use social proof where possible.",
    ctaStyle: "Close with a clear purchase CTA — 'Shop now', 'Link in bio', or 'Limited stock available'",
    inputPlaceholder: "Paste a product description, launch notes, or campaign brief…",
  },
  other: {
    purpose: "",
    toneOfVoice: "",
    audience: "",
    brandGuidelines: "",
    ctaStyle: "",
    inputPlaceholder: "",
  },
};

const ROLE_ICONS: Record<RoleKey, string> = {
  recruiter: "🎯",
  consultant: "💡",
  coach: "🌱",
  founder: "🚀",
  webshop: "🛍️",
  other: "✦",
};

const ROLE_ORDER: RoleKey[] = ["recruiter", "consultant", "coach", "founder", "webshop", "other"];

const LS_KEY = "ce-role-chosen";
const LS_ROLE = "ce-user-role";

export function useRoleSetup() {
  const isChosen = (): boolean => {
    try { return !!localStorage.getItem(LS_KEY); } catch { return false; }
  };

  const getStoredRole = (): RoleKey | null => {
    try { return localStorage.getItem(LS_ROLE) as RoleKey | null; } catch { return null; }
  };

  const storeRole = (role: RoleKey) => {
    try {
      localStorage.setItem(LS_ROLE, role);
      localStorage.setItem(LS_KEY, "1");
    } catch {}
  };

  const resetRole = () => {
    try {
      localStorage.removeItem(LS_KEY);
      localStorage.removeItem(LS_ROLE);
    } catch {}
  };

  return { isChosen, getStoredRole, storeRole, resetRole };
}

interface RoleChooserProps {
  open: boolean;
  onClose: () => void;
  onRolePicked: (role: RoleKey, prefills: RolePrefills) => void;
}

export function RoleChooser({ open, onClose, onRolePicked }: RoleChooserProps) {
  const { t } = useI18n();
  const ts = t.setup;
  const { storeRole } = useRoleSetup();
  const [selected, setSelected] = useState<RoleKey | null>(null);

  const handleSkip = () => {
    storeRole("other");
    onClose();
  };

  const handleContinue = () => {
    const role = selected ?? "other";
    storeRole(role);
    onRolePicked(role, ROLE_PREFILLS[role]);
    onClose();
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          onClick={handleSkip}
        />

        <motion.div
          key="role-modal"
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="relative z-10 bg-card rounded-2xl border border-border shadow-2xl w-full max-w-md overflow-hidden"
        >
          {/* Header */}
          <div className="px-6 pt-6 pb-4 border-b border-border/50">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">{ts.title}</h2>
                <p className="text-sm text-muted-foreground mt-0.5">{ts.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={handleSkip}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0 mt-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Role grid */}
          <div className="p-4 grid grid-cols-2 gap-2.5">
            {ROLE_ORDER.map((role) => {
              const isActive = selected === role;
              const label = ts.roles[role].label;
              const tagline = ts.roles[role].tagline;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSelected(role)}
                  className={cn(
                    "relative text-left p-3.5 rounded-xl border transition-all duration-150 group",
                    isActive
                      ? "bg-brand-muted border-brand-border ring-1 ring-brand/30"
                      : "bg-card border-border hover:border-brand-border hover:bg-brand-muted/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-lg leading-none">{ROLE_ICONS[role]}</span>
                    {isActive && (
                      <span className="w-4 h-4 rounded-full bg-brand flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 text-brand-foreground" />
                      </span>
                    )}
                  </div>
                  <p className={cn(
                    "text-sm font-semibold mt-2 transition-colors",
                    isActive ? "text-brand" : "text-foreground"
                  )}>
                    {label}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{tagline}</p>
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="px-4 pb-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {ts.skip}
            </button>
            <Button
              size="sm"
              onClick={handleContinue}
              disabled={!selected}
              className={cn(
                "gap-1.5 text-xs h-8 transition-all",
                selected
                  ? "bg-brand hover:bg-brand/90 text-brand-foreground border-0"
                  : ""
              )}
            >
              {ts.continue}
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
