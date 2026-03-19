import { useState } from "react";
import { useListProjects, Project } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { ProjectDialog } from "./project-dialog";
import { HelpDialog } from "./help-dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Pencil, Trash2, Zap, Copy, HelpCircle, Clock, LogOut } from "lucide-react";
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
}

function voiceChip(project: Project): string {
  const tone = project.toneOfVoice.trim();
  if (!tone) return "";
  const first = tone.split(/[.,\n]/)[0].trim();
  return first.length > 42 ? first.slice(0, 42) + "…" : first;
}

const LOCALE_LABELS: Record<Locale, string> = { en: "EN", da: "DA" };

export function Sidebar({ activeProjectId, onSelectProject, onShowHistory, historyActive }: SidebarProps) {
  const { data: projects, isLoading } = useListProjects();
  const { deleteProject, isDeleting, createProject } = useProjectMutations();
  const { locale, setLocale, t } = useI18n();
  const { user, logout } = useAuth();

  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<Project | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const handleEdit = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingProject(project);
    setDuplicateSource(null);
    setIsProjectDialogOpen(true);
  };

  const handleDuplicate = async (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    const existingNames = projects?.map((p) => p.name) ?? [];
    let newName = `${project.name} (copy)`;
    let counter = 2;
    while (existingNames.includes(newName)) {
      newName = `${project.name} (copy ${counter++})`;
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
    <aside className="w-56 bg-card border-r flex flex-col h-screen shrink-0">
      {/* Logo */}
      <div className="px-4 py-4 border-b border-border/50 flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center shrink-0">
          <Zap className="w-3.5 h-3.5 text-primary-foreground" />
        </div>
        <span className="font-bold text-sm tracking-tight">{t.app.name}</span>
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
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-1.5">
          {t.sidebar.brands}
        </p>
      </div>

      <ScrollArea className="flex-1 px-2 pb-4">
        {isLoading ? (
          <div className="space-y-1.5 px-1">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-md" />
            ))}
          </div>
        ) : projects?.length === 0 ? (
          <p className="text-xs text-muted-foreground px-3 py-2">
            {t.sidebar.noBrands}
          </p>
        ) : (
          <div className="space-y-0.5">
            {projects?.map((project) => {
              const isActive = project.id === activeProjectId;
              const chip = voiceChip(project);
              return (
                <div
                  key={project.id}
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    "group flex flex-col px-2.5 py-2 rounded-lg cursor-pointer transition-all",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted text-foreground/80"
                  )}
                >
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <span className="truncate font-semibold text-sm leading-tight">
                      {project.name}
                    </span>
                    <div
                      className="hidden group-hover:flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={(e) => handleEdit(project, e)}
                        className={cn(
                          "w-5 h-5 flex items-center justify-center rounded transition-colors",
                          isActive
                            ? "text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/20"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        )}
                        title={t.sidebar.delete.title}
                      >
                        <Pencil className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={(e) => handleDuplicate(project, e)}
                        className={cn(
                          "w-5 h-5 flex items-center justify-center rounded transition-colors",
                          isActive
                            ? "text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/20"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        )}
                        title="Duplicate brand"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectToDelete(project.id);
                        }}
                        className={cn(
                          "w-5 h-5 flex items-center justify-center rounded transition-colors",
                          isActive
                            ? "text-primary-foreground/70 hover:text-red-300 hover:bg-primary-foreground/20"
                            : "text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        )}
                        title={t.sidebar.delete.title}
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>

                  {chip && (
                    <span
                      className={cn(
                        "text-[10px] leading-snug mt-0.5 truncate block",
                        isActive
                          ? "text-primary-foreground/60"
                          : "text-muted-foreground"
                      )}
                    >
                      {chip}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Footer */}
      <div className="px-3 pb-3 pt-2 border-t border-border/40 shrink-0 space-y-0.5">
        {/* Language toggle */}
        <div className="flex items-center gap-1 px-2.5 py-1.5">
          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mr-1.5">
            UI
          </span>
          {(Object.keys(LOCALE_LABELS) as Locale[]).map((l) => (
            <button
              key={l}
              onClick={() => setLocale(l)}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] font-semibold transition-all",
                locale === l
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              {LOCALE_LABELS[l]}
            </button>
          ))}
        </div>

        {/* History */}
        <button
          type="button"
          onClick={onShowHistory}
          className={cn(
            "w-full flex items-center gap-2 px-2.5 py-2 rounded-lg transition-colors text-xs font-medium",
            historyActive
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {t.sidebar.history}
        </button>

        {/* How to use */}
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-xs font-medium"
        >
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          {t.sidebar.howToUse}
        </button>

        {/* User info */}
        {user && (
          <div className="flex items-center gap-2 px-2 py-1.5 mt-1 rounded-lg bg-muted/40">
            <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
              <span className="text-[9px] font-bold text-primary uppercase">
                {user.email[0]}
              </span>
            </div>
            <span className="text-[11px] text-foreground/60 truncate flex-1 font-medium leading-tight">
              {user.email}
            </span>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="shrink-0 text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded"
            >
              <LogOut className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />

      <ProjectDialog
        open={isProjectDialogOpen}
        onOpenChange={(open) => {
          setIsProjectDialogOpen(open);
          if (!open) {
            setEditingProject(null);
            setDuplicateSource(null);
          }
        }}
        project={editingProject}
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
