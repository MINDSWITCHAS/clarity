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
import { Brain } from "lucide-react";

const projectSchema = z.object({
  name: z.string().min(1, "Name is required"),
  purpose: z.string().min(1, "Required"),
  toneOfVoice: z.string().min(1, "Required"),
  audience: z.string().min(1, "Required"),
  brandGuidelines: z.string().min(1, "Required"),
  ctaStyle: z.string().min(1, "Required"),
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

const FIELD_META = [
  {
    key: "purpose" as const,
    label: "What this brand does",
    hint: "Purpose & positioning",
    placeholder:
      "What problem does this brand solve, and for whom? What's the core value proposition?\n\nE.g. We help B2B companies turn complex expertise into clear positioning. We're not a comms agency — we're a strategic partner embedded in the business.",
    minH: "min-h-[140px]",
  },
  {
    key: "toneOfVoice" as const,
    label: "How this brand sounds",
    hint: "Voice & tone",
    placeholder:
      "Describe the voice in concrete terms — not just adjectives, but how it actually behaves.\n\nE.g. Direct, slightly confrontational, always earned. No hedging. Short sentences that land hard. Writes like a sharp advisor, not a brand. Never uses exclamation marks.",
    minH: "min-h-[130px]",
  },
  {
    key: "audience" as const,
    label: "Who reads this",
    hint: "Target audience",
    placeholder:
      "Who is the exact person reading this? Their role, their daily frustrations, what makes them stop and pay attention.\n\nE.g. Senior leaders at mid-size B2B companies. Skeptical of consultants. They've heard all the buzzwords. They respect people who say something real.",
    minH: "min-h-[130px]",
  },
  {
    key: "brandGuidelines" as const,
    label: "What's in and out of bounds",
    hint: "Brand rules",
    placeholder:
      "Words, topics, formats or styles that are specifically on- or off-brand.\n\nE.g. Never use: 'synergy', 'leverage', 'game-changer'. Always: specific examples over abstract claims. Never position as the underdog. Price is never the argument.",
    minH: "min-h-[130px]",
  },
  {
    key: "ctaStyle" as const,
    label: "How content closes",
    hint: "Default CTA style",
    placeholder:
      "What's the default way this brand ends a piece of content? This is the fallback when no closing style is selected at generation time.\n\nE.g. Never a hard sell. End with a specific, low-friction invitation — like 'If this sounds familiar, let's talk.' or leave with a tension-building observation that makes the reader feel they already know what to do next.",
    minH: "min-h-[120px]",
  },
];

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
        (p) => p.name.trim().toLowerCase() === values.name.trim().toLowerCase()
      );
      if (duplicate) {
        form.setError("name", {
          message: "A brand with this name already exists",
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
                {isEditing ? "Edit brand profile" : "New brand profile"}
              </DialogTitle>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              This profile is the AI's complete writing identity for this brand.
              The more specific you are, the more distinct and on-brand every piece of output will be.
              The same source text will produce completely different content for each brand.
            </p>
            {!isEditing && initialValues?.purpose && (
              <div className="mt-2.5 px-3 py-2 rounded-lg bg-brand-muted border border-brand-border text-[11px] text-brand font-medium flex items-center gap-1.5">
                <span>✦</span>
                Fields pre-filled based on your role — edit anything you like.
              </div>
            )}
          </DialogHeader>

          <div className="px-6 py-5 overflow-y-auto space-y-6">
            {/* Brand name */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Brand name
              </Label>
              <Input
                placeholder="e.g. ESP, Porto, Acme Corp"
                {...form.register("name")}
                className="bg-background font-medium"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message}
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
                  Voice identity
                </span>
              </div>
            </div>

            {FIELD_META.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <div className="flex items-baseline gap-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {f.label}
                  </Label>
                  <span className="text-[10px] text-muted-foreground/50 normal-case tracking-normal font-normal">
                    {f.hint}
                  </span>
                </div>
                <Textarea
                  placeholder={f.placeholder}
                  className={`${f.minH} resize-y bg-background leading-relaxed text-sm`}
                  {...form.register(f.key)}
                />
                {form.formState.errors[f.key] && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors[f.key]?.message}
                  </p>
                )}
              </div>
            ))}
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
                ? "Save changes"
                : "Create brand"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
