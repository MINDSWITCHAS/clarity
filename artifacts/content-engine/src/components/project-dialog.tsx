import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Project } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const projectSchema = z.object({
  name: z.string().min(1, "Name is required"),
  purpose: z.string().min(1, "Purpose is required"),
  toneOfVoice: z.string().min(1, "Tone of voice is required"),
  audience: z.string().min(1, "Target audience is required"),
  brandGuidelines: z.string().min(1, "Brand guidelines are required"),
  ctaStyle: z.string().min(1, "CTA style is required"),
});

type ProjectFormValues = z.infer<typeof projectSchema>;

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
}

export function ProjectDialog({ open, onOpenChange, project }: ProjectDialogProps) {
  const isEditing = !!project;
  const { createProject, isCreating, updateProject, isUpdating } = useProjectMutations();
  
  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: "",
      purpose: "",
      toneOfVoice: "",
      audience: "",
      brandGuidelines: "",
      ctaStyle: "",
    },
  });

  // Reset form when project changes or dialog opens
  useEffect(() => {
    if (open) {
      if (project) {
        form.reset({
          name: project.name,
          purpose: project.purpose,
          toneOfVoice: project.toneOfVoice,
          audience: project.audience,
          brandGuidelines: project.brandGuidelines,
          ctaStyle: project.ctaStyle,
        });
      } else {
        form.reset({
          name: "",
          purpose: "",
          toneOfVoice: "",
          audience: "",
          brandGuidelines: "",
          ctaStyle: "",
        });
      }
    }
  }, [open, project, form]);

  const onSubmit = async (values: ProjectFormValues) => {
    try {
      if (isEditing && project) {
        await updateProject({ id: project.id, data: values });
      } else {
        await createProject({ data: values });
      }
      onOpenChange(false);
    } catch (e) {
      // Error handled by mutation hook toasts
    }
  };

  const isPending = isCreating || isUpdating;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] bg-card border-none shadow-2xl p-0 overflow-hidden">
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col h-full max-h-[90vh]">
          <DialogHeader className="px-6 py-4 border-b bg-muted/30">
            <DialogTitle className="text-xl font-display">
              {isEditing ? "Edit Brand Project" : "New Brand Project"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="px-6 py-6 overflow-y-auto space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Project Name</Label>
              <Input 
                id="name" 
                placeholder="e.g. Acme Corp Launch" 
                {...form.register("name")} 
                className="bg-background focus-visible:ring-primary/20"
              />
              {form.formState.errors.name && <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="purpose" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Purpose & Goals</Label>
              <Input 
                id="purpose" 
                placeholder="What are we trying to achieve?" 
                {...form.register("purpose")} 
              />
              {form.formState.errors.purpose && <p className="text-sm text-destructive">{form.formState.errors.purpose.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="toneOfVoice" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tone of Voice</Label>
                <Input 
                  id="toneOfVoice" 
                  placeholder="e.g. Professional but approachable" 
                  {...form.register("toneOfVoice")} 
                />
                {form.formState.errors.toneOfVoice && <p className="text-sm text-destructive">{form.formState.errors.toneOfVoice.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="audience" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Target Audience</Label>
                <Input 
                  id="audience" 
                  placeholder="e.g. B2B SaaS Founders" 
                  {...form.register("audience")} 
                />
                {form.formState.errors.audience && <p className="text-sm text-destructive">{form.formState.errors.audience.message}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="brandGuidelines" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Brand Guidelines</Label>
              <Textarea 
                id="brandGuidelines" 
                placeholder="Key terms, forbidden words, specific formatting rules..." 
                className="min-h-[100px] resize-y"
                {...form.register("brandGuidelines")} 
              />
              {form.formState.errors.brandGuidelines && <p className="text-sm text-destructive">{form.formState.errors.brandGuidelines.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="ctaStyle" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Call to Action Style</Label>
              <Input 
                id="ctaStyle" 
                placeholder="e.g. Direct and action-oriented (Sign up today)" 
                {...form.register("ctaStyle")} 
              />
              {form.formState.errors.ctaStyle && <p className="text-sm text-destructive">{form.formState.errors.ctaStyle.message}</p>}
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t bg-muted/30 mt-auto">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className="bg-card hover:bg-muted"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isPending}
              className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
            >
              {isPending ? "Saving..." : isEditing ? "Save Changes" : "Create Project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
