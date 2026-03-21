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

export type RoleKey = "own" | "recruiter" | "consultant" | "founder" | "webshop" | "other";

export interface RolePrefills {
  purpose: string;
  toneOfVoice: string;
  audience: string;
  brandGuidelines: string;
  ctaStyle: string;
  inputPlaceholder: string;
  demoInputText: string;
}

export const ROLE_PREFILLS: Record<RoleKey, RolePrefills> = {
  own: {
    purpose: "",
    toneOfVoice: "",
    audience: "",
    brandGuidelines: "",
    ctaStyle: "",
    inputPlaceholder: "",
    demoInputText: "",
  },
  recruiter: {
    purpose: "We help attract, engage, and convert candidates through clear, professional job communication and employer branding content.",
    toneOfVoice: "Professional, clear, structured, and trustworthy. Avoid hype. Focus on clarity and genuine role fit.",
    audience: "Job candidates, passive professionals, and hiring managers.",
    brandGuidelines: "Transform hiring communication into structured, compelling content that attracts the right candidates. No empty promises — be specific about role, culture, and growth opportunity. Avoid corporate jargon and weak job post clichés.",
    ctaStyle: "Close with a direct, specific invitation — DM to apply, link to apply, or 'learn more below'. Make it easy to take the next step.",
    inputPlaceholder: "Paste a job description, candidate brief, hiring update, or employer brand message…",
    demoInputText: "We are hiring a Senior Project Manager to lead complex client projects across digital transformation and operations. The role requires strong stakeholder management, structured execution, and the ability to translate strategy into action. We are looking for someone experienced, proactive, and comfortable working across teams.",
  },
  consultant: {
    purpose: "We transform expertise, insights, and case experience into structured, high-value content that builds authority and attracts new clients.",
    toneOfVoice: "Analytical, precise, calm, and expert-level. No fluff. Writes like a trusted senior advisor.",
    audience: "Decision-makers and business leaders at mid-size and large organisations.",
    brandGuidelines: "Turn experience into clear, credible thought leadership. Lead with insight, not services. Solve vague messaging, low differentiation, and unclear value. Never sound like a generic agency — be specific and opinionated.",
    ctaStyle: "Close with a low-friction invitation — 'If this sounds familiar, let's talk' or a thought-provoking question that invites dialogue.",
    inputPlaceholder: "Paste case study notes, client results, project insights, or a consulting observation…",
    demoInputText: "Many companies invest in growth before fixing the structural issues that limit scalability. In our recent client work, we saw that unclear ownership, fragmented reporting, and weak commercial prioritization slowed growth more than market conditions did. The biggest gains came from simplification and sharper decision structures.",
  },
  founder: {
    purpose: "We communicate vision, strategy, and business thinking in a structured and credible way that builds trust with investors, team, and market.",
    toneOfVoice: "Confident, structured, and strategic — not hype-driven. Transparent about challenges, clear about direction.",
    audience: "Investors, team members, business network, potential customers, and future hires.",
    brandGuidelines: "Turn business thinking into clear, structured communication. No vanity metrics or startup clichés. Share real progress and real setbacks. Every post should teach something, share something real, or move the business forward.",
    ctaStyle: "Close with what you are building toward or what you need — specific, honest, and forward-looking.",
    inputPlaceholder: "Paste a company update, founder reflection, pitch notes, product announcement, or strategic thought…",
    demoInputText: "Building a company is often presented as speed, growth, and momentum. But in reality, many of the most important founder decisions are about focus, trade-offs, and saying no. We have become much better at execution after reducing complexity and forcing clearer priorities across product, sales, and delivery.",
  },
  webshop: {
    purpose: "We convert products and offers into engaging, conversion-focused content that drives traffic and turns browsers into buyers.",
    toneOfVoice: "Clear, persuasive, and energetic — but controlled. Product-led with genuine enthusiasm that builds trust.",
    audience: "Consumers and online shoppers in our niche.",
    brandGuidelines: "Turn product value into clear and attractive content. Lead with benefits, not features. Use concrete language and social proof. Solve low conversion, weak product messaging, and unclear differentiation.",
    ctaStyle: "Close with a clear purchase CTA — 'Shop now', 'Link in bio', 'Limited stock', or 'Order today'.",
    inputPlaceholder: "Paste a product description, campaign brief, launch notes, or seasonal promotion…",
    demoInputText: "Our new everyday tote bag is designed for people who want something practical, durable, and minimal. It is made from heavyweight organic cotton, has reinforced straps, and works for work, shopping, and travel. The design is simple, functional, and made to last.",
  },
  other: {
    purpose: "We communicate our services, value propositions, and expertise in a clear, structured way that builds trust and converts business customers.",
    toneOfVoice: "Professional, clear, benefit-driven, and structured. Focused on outcomes over features.",
    audience: "Business customers, procurement teams, and decision-makers.",
    brandGuidelines: "Turn complex services into understandable and compelling communication. Solve unclear offers, weak messaging, and low conversion. Focus on business outcomes and concrete value — not technical jargon.",
    ctaStyle: "Close with a clear business action — book a demo, request a quote, get in touch, or download the case study.",
    inputPlaceholder: "Paste a service description, case study, client brief, or business update…",
    demoInputText: "We help industrial companies improve operational performance through structured process optimization, better reporting, and stronger execution discipline. Our work typically reduces waste, improves delivery precision, and creates a clearer basis for management decisions.",
  },
};

const TEMPLATE_ICONS: Record<Exclude<RoleKey, "own">, string> = {
  recruiter: "🎯",
  consultant: "💡",
  founder: "🚀",
  webshop: "🛒",
  other: "🤝",
};

const TEMPLATE_ORDER: Exclude<RoleKey, "own">[] = ["consultant", "other", "webshop", "recruiter", "founder"];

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
    storeRole("own");
    onClose();
  };

  const handleContinue = () => {
    const role = selected ?? "own";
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
          className="relative z-10 bg-card rounded-2xl border border-border shadow-2xl w-full max-w-lg overflow-hidden"
        >
          {/* Header */}
          <div className="px-6 pt-6 pb-4 border-b border-border/50">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">{ts.title}</h2>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-sm">{ts.subtitle}</p>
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

          <div className="p-4 space-y-3">
            {/* Custom "own" option — full-width, distinct */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-0.5 mb-2">
                {ts.customSection}
              </p>
              <button
                type="button"
                onClick={() => setSelected("own")}
                className={cn(
                  "w-full text-left p-4 rounded-xl border transition-all duration-150",
                  selected === "own"
                    ? "bg-brand-muted border-brand-border ring-1 ring-brand/30"
                    : "bg-card border-border hover:border-brand-border hover:bg-brand-muted/40"
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-muted/60 flex items-center justify-center shrink-0 text-base">
                      ✦
                    </div>
                    <div className="min-w-0">
                      <p className={cn(
                        "text-sm font-semibold leading-tight transition-colors",
                        selected === "own" ? "text-brand" : "text-foreground"
                      )}>
                        {ts.roles.own.label}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-tight">
                        {ts.roles.own.tagline}
                      </p>
                    </div>
                  </div>
                  {selected === "own" && (
                    <span className="w-5 h-5 rounded-full bg-brand flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 text-brand-foreground" />
                    </span>
                  )}
                </div>
              </button>
            </div>

            {/* Templates section */}
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-0.5 mb-2">
                {ts.templateSection}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATE_ORDER.map((role) => {
                  const isActive = selected === role;
                  const label = ts.roles[role].label;
                  const tagline = ts.roles[role].tagline;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSelected(role)}
                      className={cn(
                        "relative text-left p-3 rounded-xl border transition-all duration-150",
                        isActive
                          ? "bg-brand-muted border-brand-border ring-1 ring-brand/30"
                          : "bg-card border-border hover:border-brand-border hover:bg-brand-muted/40"
                      )}
                    >
                      <div className="flex items-start justify-between gap-1 mb-2">
                        <span className="text-base leading-none">{TEMPLATE_ICONS[role]}</span>
                        {isActive && (
                          <span className="w-4 h-4 rounded-full bg-brand flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 text-brand-foreground" />
                          </span>
                        )}
                      </div>
                      <p className={cn(
                        "text-xs font-semibold leading-snug transition-colors",
                        isActive ? "text-brand" : "text-foreground"
                      )}>
                        {label}
                      </p>
                      <p className="text-[10.5px] text-muted-foreground mt-0.5 leading-tight">{tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>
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
