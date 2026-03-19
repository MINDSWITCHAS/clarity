import { useState } from "react";
import { useListProjects, Project } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { ProjectDialog } from "./project-dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, MoreVertical, Pencil, Trash2, Zap } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

interface SidebarProps {
  activeProjectId: number | null;
  onSelectProject: (id: number) => void;
}

export function Sidebar({ activeProjectId, onSelectProject }: SidebarProps) {
  const { data: projects, isLoading } = useListProjects();
  const { deleteProject, isDeleting } = useProjectMutations();

  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<number | null>(null);

  const handleEdit = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingProject(project);
    setIsProjectDialogOpen(true);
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
        <span className="font-bold text-sm tracking-tight">Content Engine</span>
      </div>

      {/* New project */}
      <div className="px-3 py-3 border-b border-border/50">
        <Button
          onClick={() => {
            setEditingProject(null);
            setIsProjectDialogOpen(true);
          }}
          variant="outline"
          className="w-full justify-start gap-2 h-8 text-xs font-medium"
          size="sm"
        >
          <Plus className="w-3.5 h-3.5" />
          New Project
        </Button>
      </div>

      {/* Brand list */}
      <div className="px-3 pt-3 pb-1">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-1.5">
          Brands
        </p>
      </div>

      <ScrollArea className="flex-1 px-2 pb-4">
        {isLoading ? (
          <div className="space-y-1.5 px-1">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 w-full rounded-md" />
            ))}
          </div>
        ) : projects?.length === 0 ? (
          <p className="text-xs text-muted-foreground px-3 py-2">
            No projects yet.
          </p>
        ) : (
          <div className="space-y-0.5">
            {projects?.map((project) => {
              const isActive = project.id === activeProjectId;
              return (
                <div
                  key={project.id}
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    "group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-all text-sm",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted text-foreground/80"
                  )}
                >
                  <span className="truncate flex-1 font-medium text-sm">
                    {project.name}
                  </span>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ml-1",
                          isActive
                            ? "text-primary-foreground hover:bg-primary-foreground/20"
                            : "text-muted-foreground"
                        )}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36 rounded-xl">
                      <DropdownMenuItem
                        onClick={(e) => handleEdit(project, e as any)}
                        className="cursor-pointer gap-2 text-xs"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10 gap-2 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectToDelete(project.id);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      <ProjectDialog
        open={isProjectDialogOpen}
        onOpenChange={setIsProjectDialogOpen}
        project={editingProject}
      />

      <AlertDialog
        open={!!projectToDelete}
        onOpenChange={(open) => !open && setProjectToDelete(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>
              This brand and its settings will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  );
}
