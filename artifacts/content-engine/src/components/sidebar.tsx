import { useState } from "react";
import { useListProjects, Project } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { ProjectDialog } from "./project-dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, FolderKanban, MoreVertical, Pencil, Trash2, LayoutTemplate } from "lucide-react";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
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
      if (activeProjectId === projectToDelete) {
        onSelectProject(0); // clear selection
      }
      setProjectToDelete(null);
    }
  };

  return (
    <aside className="w-72 bg-card border-r flex flex-col h-screen shrink-0 z-10 shadow-[4px_0_24px_-12px_rgba(0,0,0,0.05)] relative">
      <div className="p-5 flex items-center gap-3 border-b border-border/50">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-inner">
          <LayoutTemplate className="w-4 h-4 text-primary-foreground" />
        </div>
        <h1 className="font-display font-bold text-lg tracking-tight">Content Engine</h1>
      </div>

      <div className="p-4">
        <Button 
          onClick={() => {
            setEditingProject(null);
            setIsProjectDialogOpen(true);
          }}
          className="w-full justify-start gap-2 shadow-sm border border-primary/10 hover:border-primary/20 transition-all duration-200"
          variant="secondary"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </Button>
      </div>

      <div className="px-4 pb-2">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2">Your Brands</h2>
      </div>

      <ScrollArea className="flex-1 px-2 pb-4">
        {isLoading ? (
          <div className="space-y-2 px-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-md" />
            ))}
          </div>
        ) : projects?.length === 0 ? (
          <div className="text-center p-6 text-muted-foreground">
            <FolderKanban className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="text-sm">No projects yet.</p>
            <p className="text-xs opacity-70 mt-1">Create one to get started.</p>
          </div>
        ) : (
          <div className="space-y-1">
            {projects?.map((project) => {
              const isActive = project.id === activeProjectId;
              return (
                <div
                  key={project.id}
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    "group flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200",
                    isActive 
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" 
                      : "hover:bg-muted text-foreground/80 hover:text-foreground"
                  )}
                >
                  <div className="truncate flex-1 min-w-0 pr-2">
                    <p className="text-sm font-medium truncate">{project.name}</p>
                    <p className={cn(
                      "text-[10px] truncate mt-0.5",
                      isActive ? "text-primary-foreground/70" : "text-muted-foreground"
                    )}>
                      {project.purpose}
                    </p>
                  </div>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className={cn(
                          "w-7 h-7 opacity-0 group-hover:opacity-100 transition-opacity",
                          isActive ? "text-primary-foreground hover:bg-primary-foreground/20" : "text-muted-foreground"
                        )}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40 rounded-xl shadow-lg border-border/50">
                      <DropdownMenuItem onClick={(e) => handleEdit(project, e as any)} className="cursor-pointer gap-2">
                        <Pencil className="w-4 h-4 text-muted-foreground" />
                        <span>Edit Project</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10 gap-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectToDelete(project.id);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Delete</span>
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

      <AlertDialog open={!!projectToDelete} onOpenChange={(open) => !open && setProjectToDelete(null)}>
        <AlertDialogContent className="rounded-2xl border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Delete Project?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this brand project. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border/50">Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => { e.preventDefault(); handleDelete(); }}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              {isDeleting ? "Deleting..." : "Delete Project"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  );
}
