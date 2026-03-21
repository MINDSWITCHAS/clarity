import { useState, useMemo } from "react";
import { useListProjects, Project } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { ProjectDialog, type ProjectInitialValues } from "./project-dialog";
import { HelpDialog } from "./help-dialog";
import { BillingPanel } from "./billing-panel";
import { PrivacyPanel } from "./privacy-panel";
import { ProfilePanel } from "./profile-panel";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Pencil, Trash2, Zap, Copy, HelpCircle, Clock, LogOut, Crown, AlertTriangle, Shield, User, CreditCard, ChevronUp, X as CloseX } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { useI18n } from "@/i18n/use-i18n";
import type { Locale } from "@/i18n/translations";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface SidebarProps {
  activeProjectId: number | null;
  onSelectProject: (id: number) => void;
  onShowHistory: () => void;
  historyActive?: boolean;
  rolePrefills?: import("./role-chooser").RolePrefills | null;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

function voiceChip(project: Project): string {
  const tone = project.toneOfVoice.trim();
  if (!tone) return "";
  const first = tone.split(/[.,\n]/)[0].trim();
  return first.length > 42 ? first.slice(0, 42) + "…" : first;
}

const LOCALE_LABELS: Record<Locale, string> = { en: "Engelsk", da: "Dansk" };

const JOBSEEKER_PREFILL: Record<"da" | "en", ProjectInitialValues> = {
  da: {
    purpose: "Jeg omsætter min erfaring, kompetencer og arbejdshistorik til overbevisende og struktureret kommunikation — og skaber de rette karrieremuligheder.",
    toneOfVoice: "Selvsikker, klar og professionel. Ægte og specifik — ikke generisk.",
    audience: "Recruiters, hiring managers og virksomheder inden for mit felt.",
    brandGuidelines: "Omdan erfaring til klar, overbevisende kommunikation. Vær specifik om kompetencer, resultater og værdiskabelse. Undgå fraser som 'teamplayer' og 'passioneret'. Fremhæv konkrete resultater.",
    ctaStyle: "Afslut med et klart næste skridt — connect på LinkedIn, ring for at aftale en samtale, eller 'Lad os tage en snak'.",
  },
  en: {
    purpose: "I transform my experience, skills, and work history into compelling, structured communication that creates the right career opportunities.",
    toneOfVoice: "Confident, clear, and professional. Genuine and specific — not generic.",
    audience: "Recruiters, hiring managers, and companies in my field.",
    brandGuidelines: "Turn experience into clear, compelling communication. Be specific about skills, impact, and value. Avoid phrases like 'team player' and 'passionate'. Highlight concrete results.",
    ctaStyle: "Close with a clear next step — connect on LinkedIn, call to arrange a meeting, or 'Let's have a conversation'.",
  },
};

const CREATIVE_PREFILL: Record<"da" | "en", ProjectInitialValues> = {
  da: {
    purpose: "Vi omsætter idéer, kampagner og marketing-indsigter til engagerende indhold, der skaber opmærksomhed og konverterer.",
    toneOfVoice: "Kreativ, energisk og brandbevidst. Balancerer inspiration med klar og skarp kommunikation.",
    audience: "Marketing-fagfolk, brand managers, kreative direktører og forbrugere.",
    brandGuidelines: "Omdan idéer til klart, mindeværdigt indhold. Led med konceptet, ikke eksekveringen. Undgå fladt corporate marketing-sprog. Vær modig og specifik.",
    ctaStyle: "Afslut med en engagerende invitation — følg med for mere, download, del eller besøg linket.",
  },
  en: {
    purpose: "We transform ideas, campaigns, and marketing insights into engaging content that creates attention and converts.",
    toneOfVoice: "Creative, energetic, and brand-aware. Balances inspiration with clear, sharp communication.",
    audience: "Marketing professionals, brand managers, creative directors, and consumers.",
    brandGuidelines: "Turn ideas into clear, memorable content. Lead with the concept, not the execution. Avoid bland corporate marketing speak. Be bold and specific.",
    ctaStyle: "Close with an engaging invitation — follow for more, download, share, or visit the link.",
  },
};

export function Sidebar({ activeProjectId, onSelectProject, onShowHistory, historyActive, rolePrefills, mobileOpen = false, onMobileClose }: SidebarProps) {
  const { data: projects, isLoading } = useListProjects();
  const { deleteProject, isDeleting, createProject } = useProjectMutations();
  const { locale, setLocale, t } = useI18n();
  const { user, logout, refreshUsage } = useAuth();

  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<Project | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<number | null>(null);
  const [templatePrefill, setTemplatePrefill] = useState<ProjectInitialValues | null>(null);

  const loc = locale as "da" | "en";
  const rp = t.form.rolePrefillData as Record<string, ProjectInitialValues>;
  const sidebarTemplates = useMemo(() => [
    { id: "consultant", label: t.sidebar.templateConsultant, data: rp.consultant },
    { id: "b2b",        label: t.sidebar.templateB2B,        data: rp.founder },
    { id: "webshop",    label: t.sidebar.templateRetail,     data: rp.webshop },
    { id: "jobseeker",  label: t.sidebar.templateJobseeker,  data: JOBSEEKER_PREFILL[loc] },
    { id: "creative",   label: t.sidebar.templateCreative,   data: CREATIVE_PREFILL[loc] },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [t, locale]);

  const [helpOpen, setHelpOpen] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const tier = user?.tier ?? "trial";
  const isPro = tier === "pro";
  const isPromo = tier === "promo";
  const isLimited = tier === "limited";
  const isLocked = tier === "locked";

  const planBadge = isPro
    ? { label: t.billing.pro, color: "bg-success-muted text-success border-success-border" }
    : isPromo
    ? { label: t.billing.promo, color: "bg-success-muted text-success border-success-border" }
    : isLimited
    ? { label: t.billing.trialLimited, color: "bg-upgrade-muted text-upgrade border-upgrade-border" }
    : isLocked
    ? { label: t.billing.locked, color: "bg-destructive/10 text-destructive border-destructive/20" }
    : { label: t.billing.trialActive, color: "bg-brand-muted text-brand border-brand-border" };

  const handleEdit = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingProject(project);
    setDuplicateSource(null);
    setIsProjectDialogOpen(true);
  };

  const handleDuplicate = async (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    const existingNames = projects?.map((p) => p.name) ?? [];
    const suffix = t.sidebar.duplicateSuffix;
    let newName = `${project.name} ${suffix}`;
    let counter = 2;
    while (existingNames.includes(newName)) {
      newName = `${project.name} ${suffix} ${counter++}`;
    }
    try {
      await createProject({
        data: {
          name: newName,
          purpose: project.purpose,
          toneOfVoice: project.toneOfVoice,
          audience: project.audience,
          brandGuidelines: project.brandGuidelines,
          ctaStyle: project.ctaStyle,
        },
      });
    } catch {
      // handled by mutation toasts
    }
  };

  const handleDelete = async () => {
    if (projectToDelete) {
      await deleteProject({ id: projectToDelete });
      if (activeProjectId === projectToDelete) onSelectProject(0);
      setProjectToDelete(null);
    }
  };

  return (
    <aside className={cn(
      "bg-sidebar border-r border-border/60 flex flex-col h-screen shrink-0",
      "fixed inset-y-0 left-0 z-40 w-72 md:relative md:z-auto md:w-56",
      "transition-transform duration-300 ease-in-out",
      mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full md:translate-x-0",
    )}>
      {/* Logo */}
      <div className="px-4 py-3 border-b border-border/50 flex items-center gap-2 relative">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-brand" />
        <Zap className="w-4 h-4 text-brand shrink-0" />
        <span className="font-bold text-[13px] tracking-[0.14em] uppercase text-foreground flex-1">CLARITY</span>
        <div className="flex gap-1 items-center">
          {(["da", "en"] as Locale[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLocale(l)}
              className={cn(
                "px-1.5 py-0.5 rounded text-[10px] font-semibold transition-all duration-150",
                locale === l
                  ? "bg-brand/15 text-brand"
                  : "text-foreground/40 hover:text-foreground/70"
              )}
            >
              {LOCALE_LABELS[l]}
            </button>
          ))}
          {/* Close button — mobile only */}
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Luk menu"
            className="md:hidden ml-1 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <CloseX className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Profile list section header */}
      <div className="px-3 pt-3 pb-1 border-b border-border/40">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1">
          {t.sidebar.brands}
        </p>
      </div>

      <ScrollArea className="flex-1 px-3">
        {/* Start own profile */}
        <div className="pt-2.5 pb-2">
          <button
            type="button"
            onClick={() => {
              setTemplatePrefill(null);
              setEditingProject(null);
              setDuplicateSource(null);
              setIsProjectDialogOpen(true);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-dashed border-brand/30 text-brand/80 hover:text-brand hover:border-brand/60 hover:bg-brand/5 transition-colors text-[13px] font-medium"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            {t.sidebar.startOwnProfile}
          </button>
        </div>

        {/* Template shortcuts */}
        <div className="pb-3">
          <p className="text-[9px] font-bold text-muted-foreground/60 uppercase tracking-widest px-1 mb-1.5">
            {t.sidebar.templates}
          </p>
          <div className="space-y-0.5">
            {sidebarTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setTemplatePrefill(tpl.data);
                  setEditingProject(null);
                  setDuplicateSource(null);
                  setIsProjectDialogOpen(true);
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors hover:bg-accent group"
              >
                <span className="text-[12px] font-medium text-foreground/70 group-hover:text-foreground leading-tight truncate">{tpl.label}</span>
                <span className="text-[9px] text-muted-foreground/40 italic shrink-0">{t.sidebar.templateHint}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Divider before user profiles */}
        <div className="border-t border-border/40 mb-2" />

        {isLoading ? (
          <div className="space-y-1.5 py-1">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : !projects?.length ? (
          <div className="px-1 py-4 text-center">
            <p className="text-[11px] text-muted-foreground/60 leading-relaxed">{t.sidebar.noBrandsHint}</p>
          </div>
        ) : (
          <div className="space-y-0.5 pb-2">
            {projects.map((project) => {
              const isActive = activeProjectId === project.id;
              const chip = voiceChip(project);
              return (
                <div
                  key={project.id}
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    "group relative flex flex-col gap-0.5 px-2.5 py-2.5 rounded-lg cursor-pointer transition-colors",
                    isActive
                      ? "bg-brand-muted text-brand"
                      : "text-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <span className="text-sm font-semibold truncate flex-1 leading-tight">
                      {project.name}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        title={t.sidebar.edit}
                        onClick={(e) => handleEdit(project, e)}
                        className={cn(
                          "p-2 md:p-1.5 rounded-md transition-colors",
                          isActive
                            ? "text-brand/60 hover:text-brand hover:bg-brand/10"
                            : "text-muted-foreground/50 hover:text-foreground hover:bg-muted"
                        )}
                      >
                        <Pencil className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      </button>
                      <button
                        type="button"
                        title={t.sidebar.duplicate}
                        onClick={(e) => handleDuplicate(project, e)}
                        className={cn(
                          "p-2 md:p-1.5 rounded-md transition-colors",
                          isActive
                            ? "text-brand/60 hover:text-brand hover:bg-brand/10"
                            : "text-muted-foreground/50 hover:text-foreground hover:bg-muted"
                        )}
                      >
                        <Copy className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      </button>
                      <button
                        type="button"
                        title={t.sidebar.deleteLabel}
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectToDelete(project.id);
                        }}
                        className="p-2 md:p-1.5 rounded-md text-muted-foreground/40 hover:text-destructive hover:bg-destructive/5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      </button>
                    </div>
                  </div>
                  {chip && (
                    <span className="text-[11px] text-muted-foreground truncate leading-tight">
                      {chip}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Bottom nav */}
      <div className="px-3 py-3 border-t border-border/50 space-y-0.5">
        {/* Always-visible upgrade CTA for non-pro users */}
        {!isPro && !isPromo && (
          <button
            type="button"
            onClick={() => setBillingOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 mb-1.5 bg-brand text-brand-foreground rounded-lg text-xs font-bold hover:bg-brand/90 transition-colors [box-shadow:0_2px_8px_rgba(76,111,255,0.22)]"
          >
            <Zap className="w-3 h-3" />
            {t.billing.startSubscription}
          </button>
        )}

        {/* Plan badge + billing */}
        <button
          type="button"
          onClick={() => setBillingOpen(true)}
          className={cn(
            "w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-colors mb-0.5",
            "hover:bg-accent hover:text-foreground"
          )}
        >
          {isPro || isPromo
            ? <Crown className="w-4 h-4 shrink-0 text-success" />
            : isLocked
            ? <AlertTriangle className="w-4 h-4 shrink-0 text-destructive" />
            : <Zap className="w-4 h-4 shrink-0 text-foreground/60" />
          }
          <span className="flex-1 text-left text-sm text-foreground truncate">
            {planBadge.label}
          </span>
          <span className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide", planBadge.color)}>
            {isPro || isPromo ? "✓" : (isLocked ? "!" : "→")}
          </span>
        </button>

        {/* History */}
        <button
          type="button"
          onClick={onShowHistory}
          className={cn(
            "w-full flex items-center gap-2 px-2.5 py-2 rounded-lg transition-colors text-sm font-medium",
            historyActive
              ? "bg-brand-muted text-brand"
              : "text-foreground/70 hover:text-foreground hover:bg-accent"
          )}
        >
          <Clock className="w-4 h-4 shrink-0" />
          {t.sidebar.history}
        </button>

        {/* How to use */}
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-foreground/70 hover:text-foreground hover:bg-accent transition-colors text-sm font-medium"
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          {t.sidebar.howToUse}
        </button>

        {/* User menu */}
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="w-full flex items-center gap-2 px-2 py-1.5 mt-1 rounded-lg bg-muted/40 hover:bg-accent transition-colors text-left"
              >
                <div className="w-6 h-6 rounded-full bg-brand-muted flex items-center justify-center shrink-0">
                  <span className="text-[10px] font-bold text-brand uppercase">
                    {user.email[0]}
                  </span>
                </div>
                <span className="text-[13px] text-foreground/70 flex-1 font-medium leading-tight">
                  {t.sidebar.account}
                </span>
                <ChevronUp className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-52 mb-1">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-foreground truncate">{user.email}</span>
                  <span className="text-[11px] text-muted-foreground capitalize">{planBadge.label}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                <User className="text-muted-foreground" />
                {t.sidebar.account}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setBillingOpen(true)}>
                <CreditCard className="text-muted-foreground" />
                {t.billing.title}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPrivacyOpen(true)}>
                <Shield className="text-muted-foreground" />
                {t.privacy.title}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
                <LogOut className="text-destructive" />
                {locale === "da" ? "Log ud" : "Sign out"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <ProfilePanel open={profileOpen} onClose={() => setProfileOpen(false)} />

      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />

      <BillingPanel
        open={billingOpen}
        onClose={() => setBillingOpen(false)}
        onPromoSuccess={async () => { await refreshUsage(); }}
      />

      <PrivacyPanel
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
      />

      <ProjectDialog
        open={isProjectDialogOpen}
        onOpenChange={(open) => {
          setIsProjectDialogOpen(open);
          if (!open) {
            setEditingProject(null);
            setDuplicateSource(null);
            setTemplatePrefill(null);
          }
        }}
        project={editingProject}
        initialValues={!editingProject ? (templatePrefill ?? rolePrefills) : undefined}
      />

      <AlertDialog
        open={!!projectToDelete}
        onOpenChange={(open) => !open && setProjectToDelete(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.sidebar.delete.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.sidebar.delete.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.sidebar.delete.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              {isDeleting ? t.sidebar.delete.loading : t.sidebar.delete.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  );
}
