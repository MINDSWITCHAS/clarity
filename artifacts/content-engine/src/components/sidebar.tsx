import { useState, useEffect, useRef } from "react";
import { useListProjects, Project } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { ProjectDialog } from "./project-dialog";
import { HelpDialog } from "./help-dialog";
import { BillingPanel } from "./billing-panel";
import { PrivacyPanel } from "./privacy-panel";
import { ProfilePanel } from "./profile-panel";
import { InfoModal } from "./info-modal";
import { TEMPLATE_KEYS } from "./role-chooser";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Pencil, Trash2, Zap, Copy, HelpCircle, Clock, LogOut, Crown, AlertTriangle, Shield, User, CreditCard, ChevronUp } from "lucide-react";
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
  onRoleChange?: () => void;
  openNewProjectKey?: number;
}

function voiceChip(project: Project): string {
  const tone = project.toneOfVoice.trim();
  if (!tone) return "";
  const first = tone.split(/[.,\n]/)[0].trim();
  return first.length > 42 ? first.slice(0, 42) + "…" : first;
}

export function Sidebar({ activeProjectId, onSelectProject, onShowHistory, historyActive, rolePrefills, onRoleChange, openNewProjectKey }: SidebarProps) {
  const { data: projects, isLoading } = useListProjects();
  const { deleteProject, isDeleting, createProject } = useProjectMutations();
  const { locale, setLocale, t } = useI18n();
  const { user, logout, refreshUsage } = useAuth();

  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<Project | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  // Prefills from a clicked sidebar template (overrides parent-provided rolePrefills)
  const [pendingPrefills, setPendingPrefills] = useState<import("./role-chooser").RolePrefills | null>(null);

  // When parent increments openNewProjectKey (e.g. from RoleChooser), open the new project dialog
  const prevOpenKeyRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (openNewProjectKey !== undefined && openNewProjectKey !== prevOpenKeyRef.current) {
      prevOpenKeyRef.current = openNewProjectKey;
      setEditingProject(null);
      setDuplicateSource(null);
      setIsProjectDialogOpen(true);
    }
  }, [openNewProjectKey]);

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
    <aside className="w-full h-full bg-sidebar flex flex-col overflow-hidden">
      {/* Logo */}
      <div className="px-4 py-3 border-b border-border/50 flex items-center gap-2">
        <a href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Zap className="w-4 h-4 text-foreground/55 shrink-0" />
          <span className="font-semibold text-sm tracking-[0.12em] uppercase text-foreground">CLARITY</span>
        </a>
        <div className="flex-1" />
        <div className="flex gap-1">
          {(["da", "en"] as Locale[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLocale(l)}
              className={cn(
                "px-1.5 py-0.5 rounded text-[10px] font-semibold transition-all duration-150 border",
                locale === l
                  ? "bg-brand/15 text-brand border-brand/40"
                  : "text-foreground/45 border-transparent hover:text-brand hover:bg-brand/10 hover:border-brand/40"
              )}
            >
              {t.sidebar.localeLabels[l]}
            </button>
          ))}
        </div>
      </div>

      {/* New brand */}
      <div className="px-3 py-3 border-b border-border/50">
        <Button
          onClick={() => {
            setEditingProject(null);
            setDuplicateSource(null);
            setIsProjectDialogOpen(true);
          }}
          variant="outline"
          className="w-full justify-start gap-2 h-8 text-xs font-medium"
          size="sm"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.sidebar.newBrand}
        </Button>
      </div>

      {/* Brand list */}
      <div className="px-3 pt-3 pb-1">
        <div className="flex items-center gap-1.5 px-1 mb-1.5">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            {t.sidebar.brands}
          </p>
          <InfoModal
            title={t.infoModals.roles.title}
            body={t.infoModals.roles.body}
            secondary={t.infoModals.roles.secondary}
          />
        </div>
      </div>

      {/*
        ScrollArea: px-3 gives horizontal gutter.
        The inner list uses w-full so tiles fill the column.
        Each tile is a fixed-width row: text-column(flex-1 min-w-0) + actions(shrink-0).
        Long names truncate inside the text column and can never push actions out.
      */}
      {/* Native overflow-y scroll — avoids Radix ScrollArea's display:table wrapper
          that causes children to compute w-full against table intrinsic width instead
          of the viewport width, breaking card containment. */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden w-full">
        {isLoading ? (
          <div className="space-y-1.5 py-1 px-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : !projects?.length ? (
          <p className="text-xs text-muted-foreground px-4 py-2">{t.sidebar.noBrands}</p>
        ) : (
          <div className="space-y-0.5 py-1 px-3">
            {projects.map((project) => {
              const isActive = activeProjectId === project.id;
              const chip = voiceChip(project);
              return (
                <div
                  key={project.id}
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    "group w-full max-w-full box-border flex items-center gap-1.5",
                    "pl-2.5 pr-1.5 py-2 rounded-lg cursor-pointer",
                    "overflow-hidden border transition-colors duration-150",
                    isActive
                      ? "bg-brand-muted text-brand border-brand shadow-sm"
                      : "text-foreground border-transparent hover:border-brand/30 hover:bg-brand/[0.06] hover:text-brand"
                  )}
                >
                  <div className="flex-1 min-w-0 overflow-hidden flex flex-col gap-0.5">
                    <p className={cn(
                      "text-sm leading-tight truncate",
                      isActive ? "font-semibold" : "font-medium"
                    )}>
                      {project.name}
                    </p>
                    {chip && (
                      <p className={cn(
                        "text-[11px] leading-tight truncate",
                        isActive ? "text-brand/60" : "text-muted-foreground"
                      )}>
                        {chip}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 flex items-center gap-0.5">
                    <button
                      type="button"
                      title={t.sidebar.edit}
                      onClick={(e) => handleEdit(project, e)}
                      className={cn(
                        "p-1 rounded-md transition-colors duration-100",
                        isActive
                          ? "text-brand/70 hover:text-brand hover:bg-brand/15"
                          : "text-foreground/35 group-hover:text-brand/60 hover:text-brand hover:bg-brand/10"
                      )}
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      title={t.sidebar.duplicate}
                      onClick={(e) => handleDuplicate(project, e)}
                      className={cn(
                        "p-1 rounded-md transition-colors duration-100",
                        isActive
                          ? "text-brand/70 hover:text-brand hover:bg-brand/15"
                          : "text-foreground/35 group-hover:text-brand/60 hover:text-brand hover:bg-brand/10"
                      )}
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      title={t.sidebar.deleteLabel}
                      onClick={(e) => { e.stopPropagation(); setProjectToDelete(project.id); }}
                      className={cn(
                        "p-1 rounded-md transition-colors duration-100",
                        isActive
                          ? "text-brand/60 hover:text-destructive hover:bg-destructive/10"
                          : "text-foreground/35 group-hover:text-foreground/55 hover:text-destructive hover:bg-destructive/10"
                      )}
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Skabeloner ── */}
        <div className="mt-4 mb-3 px-3">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-1.5">
            {t.sidebar.templates}
          </p>
          <div className="space-y-0.5">
            {TEMPLATE_KEYS.map((tpl) => {
              const tplT = t.roleChooser.templates[tpl.key as keyof typeof t.roleChooser.templates];
              return (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => {
                    setPendingPrefills(tplT.prefills);
                    setEditingProject(null);
                    setDuplicateSource(null);
                    setIsProjectDialogOpen(true);
                  }}
                  className={cn(
                    "group w-full box-border flex items-center gap-2",
                    "pl-2.5 pr-2.5 py-2 rounded-lg cursor-pointer text-left",
                    "overflow-hidden border border-transparent transition-colors duration-150",
                    "text-foreground/60 hover:border-border/60 hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <span className="text-base leading-none shrink-0">{tpl.icon}</span>
                  <div className="flex-1 min-w-0 overflow-hidden flex flex-col gap-0.5">
                    <p className="text-sm font-medium leading-tight truncate">{tplT.name}</p>
                    <p className="text-[11px] leading-tight truncate text-muted-foreground">{tplT.tagline}</p>
                  </div>
                  <Plus className="w-3 h-3 shrink-0 opacity-0 group-hover:opacity-50 transition-opacity" />
                </button>
              );
            })}
          </div>
        </div>
      </div>{/* end native scroll container */}

      {/* Bottom nav */}
      <div className="px-3 py-3 border-t border-border/50 space-y-0.5">
        {/* Always-visible upgrade CTA for non-pro users */}
        {!isPro && !isPromo && (
          <button
            type="button"
            onClick={() => setBillingOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 mb-1.5 bg-brand text-brand-foreground rounded-xl text-xs font-bold hover:bg-brand/90 transition-colors shadow-sm [box-shadow:0_2px_8px_rgba(37,99,235,0.22)]"
          >
            <Zap className="w-3 h-3" />
            {t.billing.startSubscription}
          </button>
        )}

        {/* History */}
        <button
          type="button"
          onClick={onShowHistory}
          className={cn(
            "w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm font-medium",
            historyActive
              ? "bg-brand-muted text-brand"
              : "text-foreground/70 ui-nav-item"
          )}
        >
          <Clock className="w-4 h-4 shrink-0" />
          {t.sidebar.history}
        </button>

        {/* How to use */}
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="ui-nav-item w-full flex items-center gap-2 px-2.5 py-2 text-foreground/70 text-sm font-medium"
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
                className="ui-nav-item w-full flex items-center gap-2 px-2 py-1.5 mt-1 bg-muted/40 text-left"
              >
                <div className="w-6 h-6 rounded-full bg-brand-muted flex items-center justify-center shrink-0">
                  <span className="text-[10px] font-bold text-brand uppercase">
                    {user.email[0]}
                  </span>
                </div>
                <span className="text-[13px] text-foreground/70 flex-1 font-medium leading-tight">
                  {t.sidebar.account}
                </span>
                <span className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide shrink-0", planBadge.color)}>
                  {isPro || isPromo ? "Pro" : (isLocked ? "!" : "Trial")}
                </span>
                <ChevronUp className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-52 mb-1">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-foreground truncate">{user.email}</span>
                  <span className="text-[11px] text-muted-foreground capitalize">
                    {user.tier === "pro"
                      ? t.sidebar.planLabels.pro
                      : user.tier === "promo"
                      ? t.sidebar.planLabels.promo
                      : user.tier === "limited"
                      ? t.sidebar.planLabels.limited
                      : user.tier === "locked"
                      ? t.sidebar.planLabels.locked
                      : t.sidebar.planLabels.trial}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                <User className="text-muted-foreground" />
                {t.sidebar.myAccount}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setBillingOpen(true)}>
                <CreditCard className="text-muted-foreground" />
                {t.sidebar.billing}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPrivacyOpen(true)}>
                <Shield className="text-muted-foreground" />
                {t.sidebar.privacyAndData}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
                <LogOut className="text-destructive" />
                {t.sidebar.signOut}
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
            setPendingPrefills(null);
          }
        }}
        project={editingProject}
        initialValues={!editingProject ? (pendingPrefills ?? rolePrefills) : undefined}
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
