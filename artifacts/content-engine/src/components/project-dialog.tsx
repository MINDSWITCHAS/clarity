import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Project, useListProjects } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

const projectSchema = z.object({
  name: z.string().min(1, "Name is required"),
  purpose: z.string().min(1, "Required"),
  toneOfVoice: z.string().min(1, "Required"),
  audience: z.string().min(1, "Required"),
  brandGuidelines: z.string().min(1, "Required"),
  ctaStyle: z.string().min(1, "Required"),
});

type ProjectFormValues = z.infer<typeof projectSchema>;

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
}

export function ProjectDialog({
  open,
  onOpenChange,
  project,
}: ProjectDialogProps) {
  const isEditing = !!project;
  const { createProject, isCreating, updateProject, isUpdating } =
    useProjectMutations();
  const { data: projects } = useListProjects();
  const { toast } = useToast();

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

  useEffect(() => {
    if (open) {
      form.reset(
        project
          ? {
              name: project.name,
              purpose: project.purpose,
              toneOfVoice: project.toneOfVoice,
              audience: project.audience,
              brandGuidelines: project.brandGuidelines,
              ctaStyle: project.ctaStyle,
            }
          : {
              name: "",
              purpose: "",
              toneOfVoice: "",
              audience: "",
              brandGuidelines: "",
              ctaStyle: "",
            }
      );
    }
  }, [open, project, form]);

  const onSubmit = async (values: ProjectFormValues) => {
    if (!isEditing) {
      const duplicate = projects?.some(
        (p) => p.name.trim().toLowerCase() === values.name.trim().toLowerCase()
      );
      if (duplicate) {
        form.setError("name", {
          message: "A project with this name already exists",
        });
        return;
      }
    }

    try {
      if (isEditing && project) {
        await updateProject({ id: project.id, data: values });
      } else {
        await createProject({ data: values });
      }
      onOpenChange(false);
    } catch {
      // handled by mutation toasts
    }
  };

  const isPending = isCreating || isUpdating;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px] bg-card border-none shadow-2xl p-0 overflow-hidden">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col max-h-[92vh]"
        >
          <DialogHeader className="px-6 py-4 border-b bg-muted/30 shrink-0">
            <DialogTitle className="text-base font-semibold">
              {isEditing ? "Edit Brand" : "New Brand"}
            </DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Describe your brand in as much detail as you like — this shapes
              every piece of generated content.
            </p>
          </DialogHeader>

          <div className="px-6 py-5 overflow-y-auto space-y-5">
            {/* Name */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Brand name
              </Label>
              <Input
                placeholder="e.g. Acme Corp"
                {...form.register("name")}
                className="bg-background"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            {/* Purpose */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Purpose & goals
              </Label>
              <Textarea
                placeholder="What does this brand do, and what are you trying to achieve with this content? Be specific — the more detail you give, the sharper the output."
                className="min-h-[140px] resize-y bg-background leading-relaxed"
                {...form.register("purpose")}
              />
              {form.formState.errors.purpose && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.purpose.message}
                </p>
              )}
            </div>

            {/* Tone of voice */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Tone of voice
              </Label>
              <Textarea
                placeholder="How should this brand sound? e.g. Direct and confident, like a peer — not a vendor. Avoids corporate jargon. Uses short sentences."
                className="min-h-[120px] resize-y bg-background leading-relaxed"
                {...form.register("toneOfVoice")}
              />
              {form.formState.errors.toneOfVoice && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.toneOfVoice.message}
                </p>
              )}
            </div>

            {/* Target audience */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Target audience
              </Label>
              <Textarea
                placeholder="Who is reading this? Their role, their problems, what they care about. e.g. B2B founders who are tired of agency fluff and want direct answers."
                className="min-h-[120px] resize-y bg-background leading-relaxed"
                {...form.register("audience")}
              />
              {form.formState.errors.audience && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.audience.message}
                </p>
              )}
            </div>

            {/* Brand guidelines */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Brand guidelines
              </Label>
              <Textarea
                placeholder="Any rules the content must follow: words to avoid, topics to stay on, specific terms to use, formatting preferences, things that are off-brand."
                className="min-h-[140px] resize-y bg-background leading-relaxed"
                {...form.register("brandGuidelines")}
              />
              {form.formState.errors.brandGuidelines && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.brandGuidelines.message}
                </p>
              )}
            </div>

            {/* CTA style */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Call to action style
              </Label>
              <Textarea
                placeholder="How should the content close? e.g. End with a specific invitation, not a generic push. Something like 'Book a 20-min call if this resonates.'"
                className="min-h-[120px] resize-y bg-background leading-relaxed"
                {...form.register("ctaStyle")}
              />
              {form.formState.errors.ctaStyle && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.ctaStyle.message}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="px-6 py-4 border-t bg-muted/30 shrink-0 flex gap-2">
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
              className="bg-primary text-primary-foreground shadow-sm"
            >
              {isPending
                ? "Saving…"
                : isEditing
                ? "Save Changes"
                : "Create Brand"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
