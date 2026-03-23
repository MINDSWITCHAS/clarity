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
  | "ehandel"
  | "jobsogende"
  | "leder"
  | "personligprofil"
  | "lokalvirksomhed";

export interface RolePrefills {
  purpose: string;
  toneOfVoice: string;
  audience: string;
  brandGuidelines: string;
  ctaStyle: string;
  inputPlaceholder: string;
  demoInputText: string;
  templateName?: string;
}

export const ROLE_PREFILLS: Record<RoleKey, RolePrefills> = {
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

export const DANISH_TEMPLATES: Array<{
  key: DanishTemplateKey;
  name: string;
  tagline: string;
  icon: string;
  prefills: RolePrefills;
}> = [
  {
    key: "konsulent",
    name: "Konsulent",
    tagline: "Thought leadership og ekspertindhold",
    icon: "💡",
    prefills: {
      templateName: "Konsulent",
      purpose:
        "Jeg kommunikerer min faglighed, min metode og den værdi jeg skaber for mine kunder. Jeg hjælper med at skabe klarhed, retning og konkrete resultater inden for mit fagområde.",
      toneOfVoice: "Tydelig, troværdig, skarp og professionel.",
      audience:
        "Jeg vil gerne ramme beslutningstagere, kunder og potentielle samarbejdspartnere, som har brug for min ekspertise.",
      brandGuidelines:
        "Undgå: for meget buzzword-sprog, for brede formuleringer og indhold uden konkret værdi.",
      ctaStyle: "Afslut med en lavkonflikt invitation — 'Lyder det bekendt, så tag fat i mig' eller et tankevækkende spørgsmål.",
      inputPlaceholder: "Indsæt noter, case-beskrivelser, indsigter eller idéer til dit næste opslag…",
      demoInputText:
        "Mange virksomheder investerer i vækst, inden de har løst de strukturelle udfordringer, der begrænser skalerbarheden. I mit seneste arbejde med en kunde så vi, at uklar ejerskab, fragmenteret rapportering og svage prioriteringer bremsede væksten mere end markedet gjorde.",
    },
  },
  {
    key: "b2b",
    name: "B2B",
    tagline: "Services, tilbud og forretningsindhold",
    icon: "🤝",
    prefills: {
      templateName: "B2B",
      purpose:
        "Jeg kommunikerer hvad vi tilbyder, hvilken forretningsværdi vi skaber, og hvorfor vores løsning er relevant. Vi hjælper virksomheder med at løse konkrete forretningsudfordringer mere effektivt og med bedre resultater.",
      toneOfVoice: "Klar, kompetent, professionel og værdidrevet.",
      audience:
        "Jeg vil gerne ramme beslutningstagere, ledere og fagpersoner i virksomheder, som kan købe eller påvirke et køb.",
      brandGuidelines:
        "Undgå: uklare budskaber, fluffy marketing-sprog og generiske claims uden substans.",
      ctaStyle:
        "Afslut med en klar forretningshandling — book en demo, anmod om tilbud, eller kom i kontakt.",
      inputPlaceholder:
        "Indsæt servicebeskrivelse, case-studie, kundeopdatering eller forretningstanker…",
      demoInputText:
        "Vi hjælper industrivirksomheder med at forbedre den operationelle performance gennem struktureret procesoptimering, bedre rapportering og stærkere eksekveringsdisciplin.",
    },
  },
  {
    key: "ehandel",
    name: "E-handel",
    tagline: "Produktindhold og konvertering",
    icon: "🛒",
    prefills: {
      templateName: "E-handel",
      purpose:
        "Jeg kommunikerer vores produkter, vores forskel, og hvorfor det er nemt og trygt at handle hos os. Vi gør det lettere for kunder at finde de rigtige produkter og føle sig trygge i deres køb.",
      toneOfVoice: "Enkel, tillidsvækkende, inspirerende og tydelig.",
      audience:
        "Jeg vil gerne ramme potentielle kunder, tidligere kunder og personer, der er tæt på at købe.",
      brandGuidelines:
        "Undgå: for meget salgssnak, overdrivelser og utydelige produktbudskaber.",
      ctaStyle:
        "Afslut med en klar og konkret opfordring: 'Shop nu', 'Link i bio', 'Begrænset lager' eller 'Bestil i dag'.",
      inputPlaceholder:
        "Indsæt produktbeskrivelse, kampagnetekst, lanceringsnoter eller sæsonpromovering…",
      demoInputText:
        "Vores nye hverdagstaske er designet til folk, der vil have noget praktisk, holdbart og minimalistisk. Den er lavet af tungt organisk bomuld, har forstærkede stropper og fungerer til arbejde, shopping og rejser.",
    },
  },
  {
    key: "jobsogende",
    name: "Jobsøgende",
    tagline: "Synlighed og personlig profil",
    icon: "🎯",
    prefills: {
      templateName: "Jobsøgende",
      purpose:
        "Jeg kommunikerer hvem jeg er, hvad jeg kan, og hvilken værdi jeg kan skabe i mit næste job. Jeg viser hvordan mine erfaringer, kompetencer og resultater kan bruges i en konkret rolle eller virksomhed.",
      toneOfVoice: "Professionel, personlig, skarp og troværdig.",
      audience:
        "Jeg vil gerne ramme arbejdsgivere, rekrutteringsansvarlige og relevante personer i mit netværk.",
      brandGuidelines:
        "Undgå: standardsprog fra CV'er, for vage formuleringer og indhold uden retning.",
      ctaStyle:
        "Afslut med en åben, specifik invitation — DM meget gerne, eller link til portefølje/profil.",
      inputPlaceholder:
        "Indsæt noter om din baggrund, kompetencer, resultater eller hvad du søger…",
      demoInputText:
        "Jeg har de seneste 5 år arbejdet med projektledelse i tech-branchen, primært med digital transformation og implementering af nye systemer. Jeg trives i rollen som bindeleddet mellem forretning og teknik.",
    },
  },
  {
    key: "leder",
    name: "Leder",
    tagline: "Lederskab, kultur og retning",
    icon: "🧭",
    prefills: {
      templateName: "Leder",
      purpose:
        "Jeg kommunikerer mit lederskab, mine perspektiver og den retning jeg skaber for mennesker, kultur og resultater. Jeg skaber retning, prioritering og fremdrift, og hjælper teams og organisationer med at lykkes bedre.",
      toneOfVoice: "Reflekteret, tydelig, rolig og autoritativ.",
      audience:
        "Jeg vil gerne ramme medarbejdere, ledere, netværk og andre professionelle, som følger mit arbejde og mine perspektiver.",
      brandGuidelines:
        "Undgå: floskler, selvhøjtidelig tone og abstrakte ledelsesbudskaber uden substans.",
      ctaStyle:
        "Afslut med en reflekteret pointe eller et direkte spørgsmål, der inviterer til dialog.",
      inputPlaceholder:
        "Indsæt refleksioner, strategiske tanker, teamerfaringer eller ledelsesperspektiver…",
      demoInputText:
        "Ledelse handler ofte om at sige nej. Ikke for at begrænse — men for at skabe plads til det, der virkelig betyder noget. Vi er blevet meget bedre til at eksekvere, siden vi begyndte at reducere kompleksitet frem for at tilføje initiativer.",
    },
  },
  {
    key: "personligprofil",
    name: "Personlig profil",
    tagline: "Personlig branding og stemme",
    icon: "🌱",
    prefills: {
      templateName: "Personlig profil",
      purpose:
        "Jeg kommunikerer mine perspektiver, min faglighed og det jeg står for. Jeg gør komplekse emner mere forståelige og deler indhold, der skaber klarhed, inspiration eller handling.",
      toneOfVoice: "Personlig, skarp, troværdig og let at forstå.",
      audience:
        "Jeg vil gerne ramme mennesker, som kan få værdi af min viden, mine erfaringer og min måde at tænke på.",
      brandGuidelines:
        "Undgå: kunstig ekspert-tone, for meget afstand og indhold uden personlig retning.",
      ctaStyle:
        "Afslut med et reflekterende spørgsmål eller en personlig invitation til at forbinde.",
      inputPlaceholder:
        "Indsæt dine tanker, perspektiver, erfaringer eller et emne du gerne vil skrive om…",
      demoInputText:
        "Mange finder det svært at skrive om sig selv. Ikke fordi de mangler noget at sige, men fordi de ikke ved, hvordan de skal pakke det ind. Det bedste content starter ofte med ét konkret punkt — ikke en hel livshistorie.",
    },
  },
  {
    key: "lokalvirksomhed",
    name: "Lokal virksomhed",
    tagline: "Lokal synlighed og kundekontakt",
    icon: "🏪",
    prefills: {
      templateName: "Lokal virksomhed",
      purpose:
        "Jeg kommunikerer hvem vi er, hvad vi tilbyder, og hvorfor lokale kunder skal vælge os. Vi gør det nemt for lokale kunder at forstå hvad vi tilbyder, og hvorfor vi er et godt valg.",
      toneOfVoice: "Imødekommende, tydelig, varm og professionel.",
      audience:
        "Jeg vil gerne ramme mennesker i lokalområdet, som har brug for vores produkter eller services.",
      brandGuidelines:
        "Undgå: for upersonlig tone, generiske budskaber og uklar lokal relevans.",
      ctaStyle:
        "Afslut med en lokal og konkret opfordring — besøg os, ring, eller book tid online.",
      inputPlaceholder:
        "Indsæt information om din virksomhed, dine produkter/ydelser eller aktuelle nyheder…",
      demoInputText:
        "Vi har drevet vores lokale virksomhed i mange år, og vi kender de fleste af vores kunder ved navn. Vi bruger lokale råvarer og leverandører, og vi er stolte af at være en del af lokalsamfundet.",
    },
  },
];

const LS_KEY = "ce-role-chosen";
const LS_ROLE = "ce-user-role";

export function useRoleSetup() {
  const isChosen = (): boolean => {
    try {
      return !!localStorage.getItem(LS_KEY);
    } catch {
      return false;
    }
  };

  const getStoredRole = (): RoleKey | null => {
    try {
      return localStorage.getItem(LS_ROLE) as RoleKey | null;
    } catch {
      return null;
    }
  };

  const storeRole = (role: string) => {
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
  onRolePicked: (role: string, prefills: RolePrefills) => void;
  onCreateBlank?: () => void;
}

export function RoleChooser({ open, onClose, onRolePicked, onCreateBlank }: RoleChooserProps) {
  const { storeRole } = useRoleSetup();
  const { t } = useI18n();
  const rc = t.roleChooser;
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const { data: userProjects } = useListProjects();
  const hasUserProjects = (userProjects?.length ?? 0) > 0;

  const handleSkip = () => {
    storeRole("other");
    onClose();
  };

  const handleTemplateSelect = (template: (typeof DANISH_TEMPLATES)[number]) => {
    storeRole(template.key);
    onRolePicked(template.key, template.prefills);
    onClose();
  };

  const handleUserProjectSelect = (project: NonNullable<typeof userProjects>[number]) => {
    storeRole("other");
    onRolePicked(project.name, {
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
    storeRole("other");
    if (onCreateBlank) {
      onCreateBlank();
    }
    onClose();
  };

  if (!open) return null;

  // Shared card height so all cards (user + template) are visually consistent
  const CARD_H = "h-[88px]";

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

            {/* ── Brugerens egne roller ── */}
            {hasUserProjects && (
              <>
                <div className="px-4 pt-4 pb-1">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    {rc.yourRoles}
                  </p>
                </div>
                <div className="px-4 pt-2 pb-3 grid grid-cols-2 gap-2">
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
                          "relative text-left p-3.5 rounded-xl border transition-all duration-150 flex flex-col justify-between",
                          CARD_H,
                          isHovered
                            ? "bg-brand-muted border-brand-border shadow-md ring-1 ring-brand/15 -translate-y-px"
                            : "bg-card border-border shadow-sm hover:border-brand-border/60 hover:bg-brand-muted/20 hover:shadow"
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-muted shrink-0">
                            <User className="w-2.5 h-2.5 text-muted-foreground" />
                          </span>
                          <p
                            className={cn(
                              "text-sm font-semibold leading-tight truncate transition-colors",
                              isHovered ? "text-brand" : "text-foreground"
                            )}
                          >
                            {project.name}
                          </p>
                        </div>
                        {project.purpose && (
                          <p className="text-[11px] text-muted-foreground leading-tight line-clamp-2 mt-1">
                            {project.purpose}
                          </p>
                        )}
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
                </div>
              </>
            )}

            {/* ── Divider ── */}
            <div className={cn("px-4 flex items-center gap-3", hasUserProjects ? "py-3" : "pt-4 pb-3")}>
              <div className="flex-1 border-t border-border/60" />
              <span className="text-[11px] text-muted-foreground font-semibold shrink-0 uppercase tracking-wider">
                {rc.orChooseTemplate}
              </span>
              <div className="flex-1 border-t border-border/60" />
            </div>

            {/* ── Template grid ── */}
            <div className="px-4 pb-4 grid grid-cols-2 gap-2">
              {DANISH_TEMPLATES.map((template) => {
                const isHovered = hoveredKey === template.key;
                return (
                  <button
                    key={template.key}
                    type="button"
                    onClick={() => handleTemplateSelect(template)}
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
                        {template.name}
                      </p>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-tight">
                      {template.tagline}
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

              {/* "+ Opret ny rolle" — altid sidst i grid */}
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

          {/* Footer */}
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
