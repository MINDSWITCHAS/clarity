import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight, Plus, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";
import { useListProjects } from "@workspace/api-client-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type RoleKey = "recruiter" | "consultant" | "coach" | "founder" | "webshop" | "other";
export type DanishTemplateKey =
  | "konsulent"
  | "b2b"
  | "detailhandel"
  | "kreativ"
  | "jobsogende";

export interface ProjectPrefills {
  purpose: string;
  toneOfVoice: string;
  audience: string;
  brandGuidelines: string;
  ctaStyle: string;
  inputPlaceholder: string;
  demoInputText: string;
  templateName?: string;
}

/** @deprecated Use ProjectPrefills instead */
export type RolePrefills = ProjectPrefills;

export const PROJECT_PREFILLS: Record<RoleKey, ProjectPrefills> = {
  recruiter: {
    purpose:
      "We help attract, engage, and convert candidates through clear, professional job communication and employer branding content.",
    toneOfVoice:
      "Professional, clear, structured, and trustworthy. Avoid hype. Focus on clarity and genuine role fit.",
    audience: "Job candidates, passive professionals, and hiring managers.",
    brandGuidelines:
      "Transform hiring communication into structured, compelling content that attracts the right candidates. No empty promises — be specific about role, culture, and growth opportunity. Avoid corporate jargon and weak job post clichés.",
    ctaStyle:
      "Close with a direct, specific invitation — DM to apply, link to apply, or 'learn more below'. Make it easy to take the next step.",
    inputPlaceholder:
      "Paste a job description, candidate brief, hiring update, or employer brand message…",
    demoInputText:
      "We are hiring a Senior Project Manager to lead complex client projects across digital transformation and operations. The role requires strong stakeholder management, structured execution, and the ability to translate strategy into action. We are looking for someone experienced, proactive, and comfortable working across teams.",
  },
  consultant: {
    purpose:
      "We transform expertise, insights, and case experience into structured, high-value content that builds authority and attracts new clients.",
    toneOfVoice: "Analytical, precise, calm, and expert-level. No fluff. Writes like a trusted senior advisor.",
    audience: "Decision-makers and business leaders at mid-size and large organisations.",
    brandGuidelines:
      "Turn experience into clear, credible thought leadership. Lead with insight, not services. Solve vague messaging, low differentiation, and unclear value. Never sound like a generic agency — be specific and opinionated.",
    ctaStyle:
      "Close with a low-friction invitation — 'If this sounds familiar, let's talk' or a thought-provoking question that invites dialogue.",
    inputPlaceholder: "Paste case study notes, client results, project insights, or a consulting observation…",
    demoInputText:
      "Many companies invest in growth before fixing the structural issues that limit scalability. In our recent client work, we saw that unclear ownership, fragmented reporting, and weak commercial prioritization slowed growth more than market conditions did. The biggest gains came from simplification and sharper decision structures.",
  },
  coach: {
    purpose:
      "We help individuals gain clarity and make progress through structured reflection, frameworks, and actionable insights.",
    toneOfVoice: "Calm, clear, reflective, and supportive — but not soft. Honest and direct without being harsh.",
    audience: "Professionals seeking growth, direction, and clarity in their career or personal development.",
    brandGuidelines:
      "Turn complex thinking into structured clarity and actionable direction. No generic positivity. Real frameworks and specific lessons. Avoid filler motivation — every piece should give the reader something they can use today.",
    ctaStyle: "End with a reflection question or a direct invitation to connect, comment, or book a call.",
    inputPlaceholder:
      "Paste session notes, key frameworks, client wins, reflection prompts, or content ideas…",
    demoInputText:
      "A lot of professionals are not actually stuck because they lack ability. They are stuck because they are carrying too many thoughts without structure. When everything feels equally important, action becomes harder. Progress often starts when we reduce noise, define the real question, and choose one clear direction.",
  },
  founder: {
    purpose:
      "We communicate vision, strategy, and business thinking in a structured and credible way that builds trust with investors, team, and market.",
    toneOfVoice:
      "Confident, structured, and strategic — not hype-driven. Transparent about challenges, clear about direction.",
    audience: "Investors, team members, business network, potential customers, and future hires.",
    brandGuidelines:
      "Turn business thinking into clear, structured communication. No vanity metrics or startup clichés. Share real progress and real setbacks. Every post should teach something, share something real, or move the business forward.",
    ctaStyle:
      "Close with what you are building toward or what you need — specific, honest, and forward-looking.",
    inputPlaceholder:
      "Paste a company update, founder reflection, pitch notes, product announcement, or strategic thought…",
    demoInputText:
      "Building a company is often presented as speed, growth, and momentum. But in reality, many of the most important founder decisions are about focus, trade-offs, and saying no. We have become much better at execution after reducing complexity and forcing clearer priorities across product, sales, and delivery.",
  },
  webshop: {
    purpose:
      "We convert products and offers into engaging, conversion-focused content that drives traffic and turns browsers into buyers.",
    toneOfVoice:
      "Clear, persuasive, and energetic — but controlled. Product-led with genuine enthusiasm that builds trust.",
    audience: "Consumers and online shoppers in our niche.",
    brandGuidelines:
      "Turn product value into clear and attractive content. Lead with benefits, not features. Use concrete language and social proof. Solve low conversion, weak product messaging, and unclear differentiation.",
    ctaStyle: "Close with a clear purchase CTA — 'Shop now', 'Link in bio', 'Limited stock', or 'Order today'.",
    inputPlaceholder: "Paste a product description, campaign brief, launch notes, or seasonal promotion…",
    demoInputText:
      "Our new everyday tote bag is designed for people who want something practical, durable, and minimal. It is made from heavyweight organic cotton, has reinforced straps, and works for work, shopping, and travel. The design is simple, functional, and made to last.",
  },
  other: {
    purpose:
      "We communicate our services, value propositions, and expertise in a clear, structured way that builds trust and converts business customers.",
    toneOfVoice: "Professional, clear, benefit-driven, and structured. Focused on outcomes over features.",
    audience: "Business customers, procurement teams, and decision-makers.",
    brandGuidelines:
      "Turn complex services into understandable and compelling communication. Solve unclear offers, weak messaging, and low conversion. Focus on business outcomes and concrete value — not technical jargon.",
    ctaStyle:
      "Close with a clear business action — book a demo, request a quote, get in touch, or download the case study.",
    inputPlaceholder: "Paste a service description, case study, client brief, or business update…",
    demoInputText:
      "We help industrial companies improve operational performance through structured process optimization, better reporting, and stronger execution discipline. Our work typically reduces waste, improves delivery precision, and creates a clearer basis for management decisions.",
  },
};

/** @deprecated Use PROJECT_PREFILLS instead */
export const ROLE_PREFILLS = PROJECT_PREFILLS;

export const TEMPLATE_KEYS: Array<{ key: DanishTemplateKey; icon: string }> = [
  { key: "konsulent", icon: "💡" },
  { key: "b2b", icon: "🤝" },
  { key: "detailhandel", icon: "🛍️" },
  { key: "kreativ", icon: "🎨" },
  { key: "jobsogende", icon: "🎯" },
];

const LS_KEY_NEW = "ce-project-chosen";
const LS_PROJECT = "ce-user-project";
const LS_KEY_OLD = "ce-role-chosen";
const LS_ROLE_OLD = "ce-user-role";

function migrateLocalStorage() {
  try {
    if (!localStorage.getItem(LS_KEY_NEW) && localStorage.getItem(LS_KEY_OLD)) {
      localStorage.setItem(LS_KEY_NEW, localStorage.getItem(LS_KEY_OLD)!);
      localStorage.removeItem(LS_KEY_OLD);
    }
    if (!localStorage.getItem(LS_PROJECT) && localStorage.getItem(LS_ROLE_OLD)) {
      localStorage.setItem(LS_PROJECT, localStorage.getItem(LS_ROLE_OLD)!);
      localStorage.removeItem(LS_ROLE_OLD);
    }
  } catch {}
}

export function useProjectSetup() {
  migrateLocalStorage();

  const isChosen = (): boolean => {
    try {
      return !!localStorage.getItem(LS_KEY_NEW);
    } catch {
      return false;
    }
  };

  const getStoredProject = (): RoleKey | null => {
    try {
      return localStorage.getItem(LS_PROJECT) as RoleKey | null;
    } catch {
      return null;
    }
  };

  const storeProject = (project: string) => {
    try {
      localStorage.setItem(LS_PROJECT, project);
      localStorage.setItem(LS_KEY_NEW, "1");
    } catch {}
  };

  const resetProject = () => {
    try {
      localStorage.removeItem(LS_KEY_NEW);
      localStorage.removeItem(LS_PROJECT);
    } catch {}
  };

  return { isChosen, getStoredProject, storeProject, resetProject };
}

/** @deprecated Use useProjectSetup instead */
export const useRoleSetup = useProjectSetup;
/** @deprecated Use getStoredProject from useProjectSetup instead */
export const getStoredRole = () => useProjectSetup().getStoredProject();
/** @deprecated Use storeProject from useProjectSetup instead */
export const storeRole = (r: string) => useProjectSetup().storeProject(r);
/** @deprecated Use resetProject from useProjectSetup instead */
export const resetRole = () => useProjectSetup().resetProject();

interface ProjectChooserProps {
  open: boolean;
  onClose: () => void;
  onProjectPicked: (project: string, prefills: ProjectPrefills) => void;
  onCreateBlank?: () => void;
}

export function ProjectChooser({ open, onClose, onProjectPicked, onCreateBlank }: ProjectChooserProps) {
  const { storeProject } = useProjectSetup();
  const { t } = useI18n();
  const rc = t.roleChooser;
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const { data: userProjects } = useListProjects();
  const hasUserProjects = (userProjects?.length ?? 0) > 0;

  const handleSkip = () => {
    storeProject("other");
    onClose();
  };

  const handleTemplateSelect = (key: DanishTemplateKey) => {
    storeProject(key);
    const tpl = rc.templates[key];
    onProjectPicked(key, tpl.prefills);
    onClose();
  };

  const handleUserProjectSelect = (project: NonNullable<typeof userProjects>[number]) => {
    storeProject("other");
    onProjectPicked(project.name, {
      purpose: project.purpose ?? "",
      toneOfVoice: project.toneOfVoice ?? "",
      audience: project.audience ?? "",
      brandGuidelines: project.brandGuidelines ?? "",
      ctaStyle: project.ctaStyle ?? "",
      inputPlaceholder: "",
      demoInputText: "",
      templateName: project.name,
    });
    onClose();
  };

  const handleCreateBlank = () => {
    storeProject("other");
    if (onCreateBlank) {
      onCreateBlank();
    }
    onClose();
  };

  if (!open) return null;

  const CARD_H = "h-[88px]";

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={handleSkip}
        />

        <motion.div
          key="project-modal"
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="relative z-10 bg-card rounded-2xl border border-border/60 shadow-xl w-full max-w-lg overflow-hidden"
        >
          <div className="px-6 pt-5 pb-4 border-b border-border/50 bg-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-foreground tracking-tight">{rc.title}</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5 leading-snug">
                  {rc.subtitle}
                </p>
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

          <div className="overflow-y-auto max-h-[72vh] bg-background/40">

            {hasUserProjects && (
              <>
                <div className="px-4 pt-4 pb-2">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {rc.yourRoles}
                  </p>
                </div>
                <div className="px-4 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
                  {userProjects!.map((project) => {
                    const hk = `user-${project.id}`;
                    const isHovered = hoveredKey === hk;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => handleUserProjectSelect(project)}
                        onMouseEnter={() => setHoveredKey(hk)}
                        onMouseLeave={() => setHoveredKey(null)}
                        className={cn(
                          "shrink-0 flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-lg border text-left transition-all duration-150",
                          isHovered
                            ? "bg-brand-muted border-brand-border shadow-sm ring-1 ring-brand/15"
                            : "bg-card border-border shadow-sm hover:border-brand-border/60 hover:bg-brand-muted/20"
                        )}
                      >
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-muted shrink-0">
                          <User className="w-2.5 h-2.5 text-muted-foreground" />
                        </span>
                        <span
                          className={cn(
                            "text-sm font-semibold leading-none whitespace-nowrap transition-colors",
                            isHovered ? "text-brand" : "text-foreground"
                          )}
                        >
                          {project.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div className={cn("px-4 flex items-center gap-3", hasUserProjects ? "py-3" : "pt-4 pb-3")}>
              <div className="flex-1 border-t border-border/60" />
              <span className="text-[11px] text-muted-foreground font-semibold shrink-0 uppercase tracking-wider">
                {rc.orChooseTemplate}
              </span>
              <div className="flex-1 border-t border-border/60" />
            </div>

            <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TEMPLATE_KEYS.map((template) => {
                const isHovered = hoveredKey === template.key;
                const tpl = rc.templates[template.key as keyof typeof rc.templates];
                return (
                  <button
                    key={template.key}
                    type="button"
                    onClick={() => handleTemplateSelect(template.key)}
                    onMouseEnter={() => setHoveredKey(template.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    className={cn(
                      "relative text-left p-3.5 rounded-xl border transition-all duration-150 flex flex-col justify-between",
                      CARD_H,
                      isHovered
                        ? "bg-brand-muted border-brand-border shadow-md ring-1 ring-brand/15 -translate-y-px"
                        : "bg-card border-border shadow-sm hover:border-brand-border/60 hover:bg-brand-muted/20 hover:shadow"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg leading-none">{template.icon}</span>
                      <p
                        className={cn(
                          "text-sm font-semibold leading-tight transition-colors",
                          isHovered ? "text-brand" : "text-foreground"
                        )}
                      >
                        {tpl.name}
                      </p>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-tight">
                      {tpl.tagline}
                    </p>
                    <span
                      className={cn(
                        "absolute bottom-2.5 right-3 text-[10px] font-semibold transition-all duration-150",
                        isHovered ? "opacity-100 text-brand" : "opacity-0"
                      )}
                    >
                      {rc.selectHover}
                    </span>
                  </button>
                );
              })}

              {(() => {
                const hk = "create-new";
                const isHovered = hoveredKey === hk;
                return (
                  <button
                    key="create-new"
                    type="button"
                    onClick={handleCreateBlank}
                    onMouseEnter={() => setHoveredKey(hk)}
                    onMouseLeave={() => setHoveredKey(null)}
                    className={cn(
                      "relative text-left p-3.5 rounded-xl border border-dashed transition-all duration-150 flex flex-col justify-between",
                      CARD_H,
                      isHovered
                        ? "bg-brand-muted border-brand/40 shadow-md ring-1 ring-brand/15 -translate-y-px"
                        : "bg-card border-border/60 shadow-sm hover:border-brand/30 hover:bg-brand-muted/20"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-brand-muted shrink-0">
                        <Plus className={cn("w-3 h-3 transition-colors", isHovered ? "text-brand" : "text-muted-foreground")} />
                      </span>
                      <p
                        className={cn(
                          "text-sm font-semibold leading-tight transition-colors",
                          isHovered ? "text-brand" : "text-muted-foreground"
                        )}
                      >
                        {rc.newRole}
                      </p>
                    </div>
                    <p className="text-[11px] text-muted-foreground/70 leading-tight">
                      {rc.startFromScratchDesc}
                    </p>
                  </button>
                );
              })()}
            </div>
          </div>

          <div className="px-4 py-3 border-t border-border/50 bg-muted/30 flex justify-end">
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {rc.skip}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

/** @deprecated Use ProjectChooser instead */
export const RoleChooser = ProjectChooser;
