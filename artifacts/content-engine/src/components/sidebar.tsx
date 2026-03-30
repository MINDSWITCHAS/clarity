import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useListProjects, Project, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { ProjectDialog } from "./project-dialog";

import { InfoModal } from "./info-modal";
import { TEMPLATE_KEYS } from "./role-chooser";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Pencil, Trash2, Copy, Crown, AlertTriangle, Zap, ChevronRight } from "lucide-react";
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
  const [pendingPrefills, setPendingPrefills] = useState<import("./role-chooser").RolePrefills | null>(null);

  const [rolesExpanded, setRolesExpanded] = useState(false);
  const [templatesExpanded, setTemplatesExpanded] = useState(true);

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

  const activeProjectName = projects?.find(p => p.id === activeProjectId)?.name;

  return (
    <aside className="w-full h-full bg-sidebar flex flex-col overflow-hidden">
      {/* New brand button */}
      <div className="px-3 pt-3.5 pb-2">
        <Button
          onClick={() => {
            setEditingProject(null);
            setDuplicateSource(null);
            setIsProjectDialogOpen(true);
          }}
          variant="ghost"
          className="w-full justify-start gap-2.5 h-9 text-xs font-semibold rounded-lg bg-brand/8 text-brand hover:bg-brand/15 hover:text-brand active:bg-brand/20 transition-all duration-150"
          size="sm"
        >
          <Plus className="w-3.5 h-3.5" />
          {t.sidebar.newBrand}
        </Button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden w-full">
        {/* Roles / Brands — collapsible section */}
        <div className="px-3 pt-2">
          <div className="w-full flex items-center gap-1.5 px-1.5 py-1.5 rounded-md hover:bg-muted/60 transition-colors duration-150 group cursor-pointer">
            <div
              role="button"
              tabIndex={0}
              aria-expanded={rolesExpanded}
              className="flex items-center gap-1.5 flex-1 min-w-0"
              onClick={() => setRolesExpanded(!rolesExpanded)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRolesExpanded(!rolesExpanded); } }}
            >
              <ChevronRight
                className={cn(
                  "w-3 h-3 text-muted-foreground/60 transition-transform duration-200 shrink-0",
                  rolesExpanded && "rotate-90"
                )}
              />
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex-1 text-left">
                {t.sidebar.brands}
              </p>
              {!rolesExpanded && activeProjectName && (
                <span className="text-[10px] text-brand font-medium truncate max-w-[80px]">
                  {activeProjectName}
                </span>
              )}
            </div>
            <InfoModal
              title={t.infoModals.roles.title}
              body={t.infoModals.roles.body}
              secondary={t.infoModals.roles.secondary}
            />
          </div>

          <div
            className={cn(
              "overflow-hidden transition-all duration-200 ease-out",
              rolesExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
            )}
          >
            {isLoading ? (
              <div className="space-y-1 py-1.5">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-lg" />
                ))}
              </div>
            ) : !projects?.length ? (
              <p className="text-xs text-muted-foreground px-2 py-2">{t.sidebar.noBrands}</p>
            ) : (
              <div className="space-y-0.5 py-1.5">
                {projects.map((project) => {
                  const isActive = activeProjectId === project.id;
                  const chip = voiceChip(project);
                  return (
                    <div
                      key={project.id}
                      onClick={() => onSelectProject(project.id)}
                      className={cn(
                        "group w-full max-w-full box-border flex items-center gap-1.5",
                        "pl-3 pr-1.5 py-2 rounded-lg cursor-pointer",
                        "overflow-hidden transition-all duration-150",
                        isActive
                          ? "bg-brand/10 text-brand"
                          : "text-foreground hover:bg-muted/70 hover:text-foreground"
                      )}
                    >
                      <div className={cn(
                        "w-1 self-stretch rounded-full shrink-0 transition-all duration-150",
                        isActive ? "bg-brand" : "bg-transparent"
                      )} />
                      <div className="flex-1 min-w-0 overflow-hidden flex flex-col gap-0.5">
                        <p className={cn(
                          "text-[13px] leading-tight truncate",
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
                      <div className={cn(
                        "shrink-0 flex items-center gap-0.5 transition-opacity duration-150",
                        isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      )}>
                        <button
                          type="button"
                          title={t.sidebar.edit}
                          onClick={(e) => handleEdit(project, e)}
                          className="p-1 rounded-md text-foreground/40 hover:text-brand hover:bg-brand/10 transition-colors duration-100"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                        </button>
                        <button
                          type="button"
                          title={t.sidebar.duplicate}
                          onClick={(e) => handleDuplicate(project, e)}
                          className="p-1 rounded-md text-foreground/40 hover:text-brand hover:bg-brand/10 transition-colors duration-100"
                        >
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                        </button>
                        <button
                          type="button"
                          title={t.sidebar.deleteLabel}
                          onClick={(e) => { e.stopPropagation(); setProjectToDelete(project.id); }}
                          className="p-1 rounded-md text-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-colors duration-100"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="mx-3 my-1.5 border-t border-border/30" />

        {/* Templates — collapsible section */}
        <div className="px-3 pb-3">
          <button
            type="button"
            aria-expanded={templatesExpanded}
            onClick={() => setTemplatesExpanded(!templatesExpanded)}
            className="w-full flex items-center gap-1.5 px-1.5 py-1.5 rounded-md hover:bg-muted/60 transition-colors duration-150 group"
          >
            <ChevronRight
              className={cn(
                "w-3 h-3 text-muted-foreground/60 transition-transform duration-200 shrink-0",
                templatesExpanded && "rotate-90"
              )}
            />
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex-1 text-left">
              {t.sidebar.templates}
            </p>
          </button>

          <div
            className={cn(
              "overflow-hidden transition-all duration-200 ease-out",
              templatesExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
            )}
          >
            <div className="space-y-0.5 pt-1">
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
                      "pl-3 pr-3 py-2 rounded-lg cursor-pointer text-left",
                      "overflow-hidden transition-all duration-150",
                      "text-foreground/60 hover:bg-muted/70 hover:text-foreground"
                    )}
                  >
                    <span className="text-base leading-none shrink-0">{tpl.icon}</span>
                    <div className="flex-1 min-w-0 overflow-hidden flex flex-col gap-0.5">
                      <p className="text-[13px] font-medium leading-tight truncate">{tplT.name}</p>
                      <p className="text-[11px] leading-tight truncate text-muted-foreground">{tplT.tagline}</p>
                    </div>
                    <Plus className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-60 transition-opacity duration-150" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom nav */}
      <div className="px-3 py-3 border-t border-border/30 space-y-0.5">
        {!isPro && !isPromo && (
          <button
            type="button"
            onClick={() => onUpgrade?.()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-brand text-brand-foreground rounded-lg text-[13px] font-bold hover:bg-brand/90 transition-all duration-150 shadow-sm hover:shadow-md"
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
