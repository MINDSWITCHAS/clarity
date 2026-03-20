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
import { useI18n } from "@/i18n/use-i18n";
import { Brain } from "lucide-react";

const projectSchema = z.object({
  name: z.string().min(1),
  purpose: z.string().min(1),
  toneOfVoice: z.string().min(1),
  audience: z.string().min(1),
  brandGuidelines: z.string().min(1),
  ctaStyle: z.string().min(1),
});

type ProjectFormValues = z.infer<typeof projectSchema>;

export interface ProjectInitialValues {
  purpose?: string;
  toneOfVoice?: string;
  audience?: string;
  brandGuidelines?: string;
  ctaStyle?: string;
}

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
  initialValues?: ProjectInitialValues | null;
}

export function ProjectDialog({
  open,
  onOpenChange,
  project,
  initialValues,
}: ProjectDialogProps) {
  const isEditing = !!project;
  const { createProject, isCreating, updateProject, isUpdating } =
    useProjectMutations();
  const { data: projects } = useListProjects();
  const { toast } = useToast();
  const { t } = useI18n();
  const pd = t.projectDialog;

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
              purpose: initialValues?.purpose ?? "",
              toneOfVoice: initialValues?.toneOfVoice ?? "",
              audience: initialValues?.audience ?? "",
              brandGuidelines: initialValues?.brandGuidelines ?? "",
              ctaStyle: initialValues?.ctaStyle ?? "",
            }
      );
    }
  }, [open, project, initialValues, form]);

  const onSubmit = async (values: ProjectFormValues) => {
    if (!isEditing) {
      const duplicate = projects?.some(
        (p: any) => p.name.trim().toLowerCase() === values.name.trim().toLowerCase()
      );
      if (duplicate) {
        form.setError("name", { message: pd.brandNameDuplicate });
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

  const fieldDefs = [
    { key: "purpose" as const, minH: "min-h-[140px]" },
    { key: "toneOfVoice" as const, minH: "min-h-[130px]" },
    { key: "audience" as const, minH: "min-h-[130px]" },
    { key: "brandGuidelines" as const, minH: "min-h-[130px]" },
    { key: "ctaStyle" as const, minH: "min-h-[120px]" },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[660px] bg-card border-none shadow-2xl p-0 overflow-hidden">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col max-h-[92vh]"
        >
          <DialogHeader className="px-6 py-4 border-b bg-muted/30 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded-md bg-brand-muted flex items-center justify-center shrink-0">
                <Brain className="w-3.5 h-3.5 text-brand" />
              </div>
              <DialogTitle className="text-base font-semibold">
                {isEditing ? pd.editTitle : pd.createTitle}
              </DialogTitle>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              {pd.headerDesc}
            </p>
            {!isEditing && initialValues?.purpose && (
              <div className="mt-2.5 px-3 py-2 rounded-lg bg-brand-muted border border-brand-border text-[11px] text-brand font-medium flex items-center gap-1.5">
                <span>✦</span>
                {pd.prefillNote}
              </div>
            )}
          </DialogHeader>

          <div className="px-6 py-5 overflow-y-auto space-y-6">
            {/* Brand name */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {pd.brandNameLabel}
              </Label>
              <Input
                placeholder={pd.brandNamePlaceholder}
                {...form.register("name")}
                className="bg-background font-medium placeholder:text-muted-foreground/40"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message || pd.brandNameDuplicate}
                </p>
              )}
            </div>

            {/* Divider */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border/40" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-card px-2 text-[10px] uppercase tracking-widest font-semibold text-muted-foreground/60">
                  {pd.dividerLabel}
                </span>
              </div>
            </div>

            {fieldDefs.map((f) => {
              const fieldT = pd.fields[f.key];
              return (
                <div key={f.key} className="space-y-1.5">
                  <div className="flex items-baseline gap-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {fieldT.label}
                    </Label>
                    <span className="text-[10px] text-muted-foreground/50 normal-case tracking-normal font-normal">
                      {fieldT.hint}
                    </span>
                  </div>
                  <Textarea
                    placeholder={fieldT.placeholder}
                    className={`${f.minH} resize-y bg-background leading-relaxed text-sm placeholder:text-muted-foreground/35`}
                    {...form.register(f.key)}
                  />
                  {form.formState.errors[f.key] && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors[f.key]?.message}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <DialogFooter className="px-6 py-4 border-t bg-muted/30 shrink-0 flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="bg-card hover:bg-muted"
            >
              {pd.cancel}
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-primary text-primary-foreground shadow-sm"
            >
              {isPending
                ? pd.saving
                : isEditing
                ? pd.save
                : pd.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
