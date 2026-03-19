import { useState, useEffect, useCallback } from "react";
import {
  Project,
  ContentOutputType,
  GenerateContentBodyLanguage,
  ContentOutputRequest,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sparkles,
  Linkedin,
  Twitter,
  Instagram,
  Presentation,
  Facebook,
  Check,
  AlertCircle,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from "framer-motion";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const OUTPUT_TYPES = [
  { id: "linkedin_post", label: "LinkedIn", icon: Linkedin },
  { id: "x_post", label: "X Post", icon: Twitter },
  { id: "instagram_caption", label: "Instagram", icon: Instagram },
  { id: "facebook_post", label: "Facebook", icon: Facebook },
  { id: "presentation_outline", label: "Presentation", icon: Presentation },
] as const;

interface FormState {
  inputText: string;
  language: GenerateContentBodyLanguage;
  selectedOutputs: Record<string, number>;
}

interface GeneratorFormProps {
  project: Project;
  onGenerate: (data: {
    inputText: string;
    language: GenerateContentBodyLanguage;
    outputs: ContentOutputRequest[];
  }) => void;
  isGenerating: boolean;
}

function StepLabel({
  number,
  label,
  done,
}: {
  number: number;
  label: string;
  done: boolean;
}) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <div
        className={cn(
          "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors",
          done
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground border border-border"
        )}
      >
        {done ? <Check className="w-3.5 h-3.5" /> : number}
      </div>
      <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
        {label}
      </span>
    </div>
  );
}

function loadFormState(projectId: number): FormState {
  try {
    const saved = localStorage.getItem(`ce-form-${projectId}`);
    if (saved) return JSON.parse(saved) as FormState;
  } catch {}
  return {
    inputText: "",
    language: "english",
    selectedOutputs: {},
  };
}

function saveFormState(projectId: number, state: FormState) {
  try {
    localStorage.setItem(`ce-form-${projectId}`, JSON.stringify(state));
  } catch {}
}

export function GeneratorForm({
  project,
  onGenerate,
  isGenerating,
}: GeneratorFormProps) {
  const [state, setState] = useState<FormState>(() =>
    loadFormState(project.id)
  );

  const { inputText, language, selectedOutputs } = state;

  // Reload state when project changes
  useEffect(() => {
    setState(loadFormState(project.id));
  }, [project.id]);

  // Auto-save to localStorage on every state change
  useEffect(() => {
    saveFormState(project.id, state);
  }, [project.id, state]);

  const setInputText = useCallback(
    (text: string) =>
      setState((s) => ({ ...s, inputText: text })),
    []
  );

  const setLanguage = useCallback(
    (lang: GenerateContentBodyLanguage) =>
      setState((s) => ({ ...s, language: lang })),
    []
  );

  const handleToggleOutput = useCallback((typeId: string) => {
    setState((s) => {
      const next = { ...s.selectedOutputs };
      if (next[typeId]) {
        delete next[typeId];
      } else {
        next[typeId] = 1;
      }
      return { ...s, selectedOutputs: next };
    });
  }, []);

  const handleUpdateCount = useCallback(
    (typeId: string, delta: number, e: React.MouseEvent) => {
      e.stopPropagation();
      setState((s) => {
        const current = s.selectedOutputs[typeId] ?? 1;
        const next = current + delta;
        if (next < 1 || next > 10) return s;
        return { ...s, selectedOutputs: { ...s.selectedOutputs, [typeId]: next } };
      });
    },
    []
  );

  const hasText = inputText.trim().length > 10;
  const hasOutputs = Object.keys(selectedOutputs).length > 0;
  const isReady = hasText && hasOutputs;

  const missingReasons: string[] = [];
  if (!hasText) missingReasons.push("Paste source text (minimum 10 characters)");
  if (!hasOutputs) missingReasons.push("Select at least one output type");

  const totalOutputs = Object.values(selectedOutputs).reduce((a, b) => a + b, 0);

  const handleSubmit = () => {
    if (!isReady) return;
    const outputs: ContentOutputRequest[] = Object.entries(selectedOutputs).map(
      ([type, count]) => ({ type: type as ContentOutputType, count })
    );
    onGenerate({ inputText, language, outputs });
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Project header */}
      <div className="px-6 py-3.5 border-b border-border/50 bg-card/60 flex items-center gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-foreground">{project.name}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold uppercase tracking-wide border border-primary/15">
              Active
            </span>
          </div>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {project.toneOfVoice} · {project.audience}
          </p>
        </div>
      </div>

      {/* Scrollable form body */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6 space-y-8 max-w-2xl">

          {/* Step 1 — Source text */}
          <section>
            <StepLabel number={1} label="Source text or transcript" done={hasText} />
            <Textarea
              placeholder="Paste raw notes, an interview transcript, an article, a voice memo — anything you want to turn into content. The more context you give, the better the output."
              className="min-h-[200px] text-sm leading-relaxed p-4 bg-card border-border/60 focus-visible:ring-primary/20 focus-visible:border-primary/40 rounded-xl resize-y"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
            {inputText.length > 0 && !hasText && (
              <p className="mt-2 text-xs text-amber-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Add a bit more ({inputText.trim().length}/10 characters)
              </p>
            )}
          </section>

          {/* Step 2 — Language */}
          <section>
            <StepLabel number={2} label="Language" done={true} />
            <div className="flex gap-2">
              {(
                [
                  { id: "english", label: "English" },
                  { id: "danish", label: "Danish" },
                  { id: "both", label: "Both" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  onClick={() => setLanguage(lang.id)}
                  className={cn(
                    "px-5 py-2 rounded-lg text-sm font-medium transition-all border",
                    language === lang.id
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground"
                  )}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            {language === "both" && (
              <p className="mt-2 text-xs text-muted-foreground">
                Generates separate Danish and English versions of each output.
              </p>
            )}
          </section>

          {/* Step 3 — Output types */}
          <section>
            <StepLabel number={3} label="Output types" done={hasOutputs} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OUTPUT_TYPES.map((type) => {
                const isSelected = !!selectedOutputs[type.id];
                const count = selectedOutputs[type.id] ?? 1;
                const Icon = type.icon;

                return (
                  <div
                    key={type.id}
                    onClick={() => handleToggleOutput(type.id)}
                    className={cn(
                      "rounded-xl border cursor-pointer transition-all select-none",
                      isSelected
                        ? "border-primary/50 bg-primary/[0.03] shadow-sm"
                        : "border-border/60 bg-card hover:border-border hover:bg-muted/30"
                    )}
                  >
                    <div className="flex items-center gap-3 p-3.5">
                      <div
                        className={cn(
                          "w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors",
                          isSelected
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-muted-foreground/30"
                        )}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                      <Icon
                        className={cn(
                          "w-4 h-4 shrink-0",
                          isSelected ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                      <span
                        className={cn(
                          "text-sm font-medium",
                          isSelected ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {type.label}
                      </span>
                    </div>

                    <AnimatePresence>
                      {isSelected && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div
                            className="mx-3.5 mb-3 pt-2.5 border-t border-primary/10 flex items-center justify-between"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="text-xs text-muted-foreground font-medium">
                              Variations
                            </span>
                            <div className="flex items-center gap-1 bg-background border border-border/60 rounded-lg overflow-hidden">
                              <button
                                className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors"
                                onClick={(e) => handleUpdateCount(type.id, -1, e)}
                                disabled={count <= 1}
                              >
                                −
                              </button>
                              <span className="w-6 text-center text-sm font-semibold">
                                {count}
                              </span>
                              <button
                                className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors"
                                onClick={(e) => handleUpdateCount(type.id, +1, e)}
                                disabled={count >= 10}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
            {!hasOutputs && (
              <p className="mt-3 text-xs text-muted-foreground flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Select at least one output type
              </p>
            )}
          </section>

          <div className="h-2" />
        </div>
      </div>

      {/* Sticky generate bar */}
      <div className="border-t border-border/50 bg-card/90 backdrop-blur-md px-6 py-4 flex items-center justify-between gap-6 shrink-0">
        <div className="flex-1 min-w-0">
          {!isReady ? (
            <div className="flex flex-col gap-0.5">
              {missingReasons.map((reason) => (
                <p
                  key={reason}
                  className="text-xs text-muted-foreground flex items-center gap-1.5"
                >
                  <span className="w-1 h-1 rounded-full bg-muted-foreground/40 shrink-0" />
                  {reason}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Ready to generate{" "}
              <span className="font-semibold text-foreground">
                {totalOutputs} {totalOutputs === 1 ? "piece" : "pieces"}
              </span>{" "}
              for{" "}
              <span className="font-semibold text-foreground">
                {project.name}
              </span>
            </p>
          )}
        </div>

        <Button
          size="lg"
          disabled={!isReady || isGenerating}
          onClick={handleSubmit}
          className={cn(
            "shrink-0 rounded-xl px-7 h-12 font-semibold text-sm transition-all duration-200",
            isReady && !isGenerating
              ? "bg-primary text-primary-foreground shadow-md hover:shadow-lg hover:-translate-y-0.5"
              : "opacity-50 cursor-not-allowed"
          )}
        >
          {isGenerating ? (
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 animate-pulse" />
              Generating…
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              Generate Content
            </span>
          )}
        </Button>
      </div>
    </div>
  );
}
