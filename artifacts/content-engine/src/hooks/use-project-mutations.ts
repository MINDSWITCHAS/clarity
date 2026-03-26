import { useQueryClient } from "@tanstack/react-query";
import { 
  useCreateProject, 
  useUpdateProject, 
  useDeleteProject,
  getListProjectsQueryKey
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/i18n/use-i18n";

export function useProjectMutations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useI18n();
  const rt = t.sidebar.roleToasts;

  const invalidateProjects = () =>
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });

  const createMutation = useCreateProject({
    mutation: {
      onSuccess: () => {
        invalidateProjects();
        toast({ title: rt.created });
      },
      onError: (error) => {
        toast({ 
          title: rt.createFailed, 
          description: error.data?.error || rt.unknownError,
          variant: "destructive"
        });
      }
    }
  });

  const updateMutation = useUpdateProject({
    mutation: {
      onSuccess: () => {
        invalidateProjects();
        toast({ title: rt.updated });
      },
      onError: (error) => {
        toast({ 
          title: rt.updateFailed, 
          description: error.data?.error || rt.unknownError,
          variant: "destructive"
        });
      }
    }
  });

  const deleteMutation = useDeleteProject({
    mutation: {
      onSuccess: () => {
        invalidateProjects();
        toast({ title: rt.deleted });
      },
      onError: (error) => {
        toast({ 
          title: rt.deleteFailed, 
          description: error.data?.error || rt.unknownError,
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
