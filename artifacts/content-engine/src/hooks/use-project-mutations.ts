import { useQueryClient } from "@tanstack/react-query";
import { 
  useCreateProject, 
  useUpdateProject, 
  useDeleteProject,
  getListProjectsQueryKey
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

/**
 * Wrapper hook to provide easy-to-use mutations with automatic cache invalidation
 * and toast notifications for the Project resource.
 */
export function useProjectMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const invalidateProjects = () => {
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

  const createMutation = useCreateProject({
    mutation: {
      onSuccess: () => {
        invalidateProjects();
        toast({ title: "Project created successfully" });
      },
      onError: (error) => {
        toast({ 
          title: "Failed to create project", 
          description: error.data?.error || "An unknown error occurred",
          variant: "destructive"
        });
      }
    }
  });

  const updateMutation = useUpdateProject({
    mutation: {
      onSuccess: () => {
        invalidateProjects();
        toast({ title: "Project updated successfully" });
      },
      onError: (error) => {
        toast({ 
          title: "Failed to update project", 
          description: error.data?.error || "An unknown error occurred",
          variant: "destructive"
        });
      }
    }
  });

  const deleteMutation = useDeleteProject({
    mutation: {
      onSuccess: () => {
        invalidateProjects();
        toast({ title: "Project deleted successfully" });
      },
      onError: (error) => {
        toast({ 
          title: "Failed to delete project", 
          description: error.data?.error || "An unknown error occurred",
          variant: "destructive"
        });
      }
    }
  });

  return {
    createProject: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateProject: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteProject: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
