import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useListProjects, Project, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { ProjectDialog } from "./project-dialog";

import { InfoModal } from "./info-modal";
import { TEMPLATE_KEYS } from "./role-chooser";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Pencil, Trash2, Copy, Crown, AlertTriangle, Zap } from "lucide-react";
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
  onUpgrade?: () => void;
}

function voiceChip(project: Project): string {
  const tone = project.toneOfVoice.trim();
  if (!tone) return "";
  const first = tone.split(/[.,\n]/)[0].trim();
  return first.length > 42 ? first.slice(0, 42) + "…" : first;
}

export function Sidebar({ activeProjectId, onSelectProject, onShowHistory, historyActive, rolePrefills, onRoleChange, openNewProjectKey, onUpgrade }: SidebarProps) {
  const queryClient = useQueryClient();
  const { data: projects, isLoading } = useListProjects();
  const { deleteProject, isDeleting, createProject } = useProjectMutations();
  const { t } = useI18n();
  const { user } = useAuth();

  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<Project | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<number | null>(null);
  // Prefills from a clicked sidebar template (overrides parent-provided rolePrefills)
  const [pendingPrefills, setPendingPrefills] = useState<import("./role-chooser").RolePrefills | null>(null);

  const prevOpenKeyRef = useRef<number | undefined>(openNewProjectKey);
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
      const deletingId = projectToDelete;
      setProjectToDelete(null);
      if (activeProjectId === deletingId) onSelectProject(0);
      const queryKey = getListProjectsQueryKey();
      const previous = queryClient.getQueryData<Project[]>(queryKey);
      queryClient.setQueryData<Project[]>(queryKey, (old) =>
        old ? old.filter((p) => p.id !== deletingId) : old
      );
      try {
        await deleteProject({ id: deletingId });
      } catch {
        queryClient.setQueryData(queryKey, previous);
      }
    }
  };

  return (
    <aside className="w-full h-full bg-sidebar flex flex-col overflow-hidden">
      {/* New brand */}
      <div className="px-3 py-3.5 border-b border-border/40">
        <Button
          onClick={() => {
            setEditingProject(null);
            setDuplicateSource(null);
            setIsProjectDialogOpen(true);
          }}
          variant="outline"
          className="w-full justify-start gap-2 h-9 text-xs font-semibold rounded-xl border-dashed border-2 border-brand/30 text-brand hover:bg-brand/5 hover:border-brand/50"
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
                    "pl-3 pr-1.5 py-2.5 rounded-xl cursor-pointer",
                    "overflow-hidden border-2 transition-all duration-200",
                    isActive
                      ? "bg-brand/8 text-brand border-brand/60 shadow-[0_2px_8px_rgba(37,99,235,0.12)]"
                      : "text-foreground border-transparent hover:border-brand/20 hover:bg-brand/[0.04] hover:text-brand"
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
        <div className="mt-5 mb-3 px-3">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-2">
            {t.sidebar.templates}
          </p>
          <div className="space-y-1">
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
                    "group w-full box-border flex items-center gap-2.5",
                    "pl-3 pr-3 py-2.5 rounded-xl cursor-pointer text-left",
                    "overflow-hidden border border-transparent transition-all duration-200",
                    "text-foreground/60 hover:border-border/50 hover:bg-card hover:text-foreground hover:shadow-sm"
                  )}
                >
                  <span className="text-base leading-none shrink-0">{tpl.icon}</span>
                  <div className="flex-1 min-w-0 overflow-hidden flex flex-col gap-0.5">
                    <p className="text-sm font-medium leading-tight truncate">{tplT.name}</p>
                    <p className="text-[11px] leading-tight truncate text-muted-foreground">{tplT.tagline}</p>
                  </div>
                  <Plus className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" />
                </button>
              );
            })}
          </div>
        </div>
      </div>{/* end native scroll container */}

      {/* Bottom nav */}
      <div className="px-3 py-3.5 border-t border-border/40 space-y-0.5">
        {!isPro && !isPromo && (
          <button
            type="button"
            onClick={() => onUpgrade?.()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 mb-1.5 bg-brand text-brand-foreground rounded-xl text-[13px] font-bold hover:bg-brand/90 transition-all shadow-md hover:shadow-lg [box-shadow:0_4px_14px_rgba(37,99,235,0.28)]"
          >
            <Zap className="w-3.5 h-3.5" />
            {t.billing.startSubscription}
          </button>
        )}
      </div>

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
