import { useState } from "react";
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
  { id: "linkedin_post", label: "LinkedIn Post", icon: Linkedin },
  { id: "x_post", label: "X Post", icon: Twitter },
  { id: "instagram_caption", label: "Instagram Caption", icon: Instagram },
  { id: "facebook_post", label: "Facebook Post", icon: Facebook },
  { id: "presentation_outline", label: "Presentation Outline", icon: Presentation },
] as const;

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

export function GeneratorForm({
  project,
  onGenerate,
  isGenerating,
}: GeneratorFormProps) {
  const [inputText, setInputText] = useState("");
  const [language, setLanguage] = useState<GenerateContentBodyLanguage>("english");
  const [selectedOutputs, setSelectedOutputs] = useState<Record<string, number>>({});

  const handleToggleOutput = (typeId: string) => {
    setSelectedOutputs((prev) => {
      const next = { ...prev };
      if (next[typeId]) {
        delete next[typeId];
      } else {
        next[typeId] = 1;
      }
      return next;
    });
  };

  const handleUpdateCount = (typeId: string, delta: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedOutputs((prev) => {
      const current = prev[typeId] ?? 1;
      const next = current + delta;
      if (next < 1 || next > 10) return prev;
      return { ...prev, [typeId]: next };
    });
  };

  const hasText = inputText.trim().length > 10;
  const hasOutputs = Object.keys(selectedOutputs).length > 0;
  const isReady = hasText && hasOutputs;

  const missingReasons: string[] = [];
  if (!hasText) missingReasons.push("Paste source text (minimum 10 characters)");
  if (!hasOutputs) missingReasons.push("Select at least one output type");

  const handleSubmit = () => {
    if (!isReady) return;
    const outputs: ContentOutputRequest[] = Object.entries(selectedOutputs).map(
      ([type, count]) => ({ type: type as ContentOutputType, count })
    );
    onGenerate({ inputText, language, outputs });
  };

  const totalOutputs = Object.values(selectedOutputs).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Project header */}
      <div className="px-8 py-5 border-b border-border/50 bg-card/60 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-foreground">{project.name}</h2>
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-widest border border-primary/20">
              Active
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {project.toneOfVoice} · {project.audience}
          </p>
        </div>
      </div>

      {/* Form body */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-8 space-y-10 max-w-2xl">

          {/* Step 1 — Source text */}
          <section>
            <StepLabel number={1} label="Paste source text or transcript" done={hasText} />
            <Textarea
              placeholder="Paste your raw text, notes, interview transcript, article, or any other source material here…"
              className="min-h-[180px] text-sm leading-relaxed p-4 bg-card border-border/60 focus-visible:ring-primary/20 focus-visible:border-primary/40 rounded-xl resize-y"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />
            {inputText.length > 0 && !hasText && (
              <p className="mt-2 text-xs text-amber-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Add a bit more text to continue ({inputText.trim().length}/10 characters)
              </p>
            )}
          </section>

          {/* Step 2 — Language */}
          <section>
            <StepLabel number={2} label="Choose language" done={true} />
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
            <p className="mt-2 text-xs text-muted-foreground">
              {language === "both"
                ? "Both Danish and English versions will be generated."
                : `Content will be generated in ${language === "english" ? "English" : "Danish"}.`}
            </p>
          </section>

          {/* Step 3 — Output types */}
          <section>
            <StepLabel number={3} label="Choose output types" done={hasOutputs} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OUTPUT_TYPES.map((type) => {
                const isSelected = !!selectedOutputs[type.id];
                const Icon = type.icon;
                const count = selectedOutputs[type.id] ?? 1;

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
                          transition={{ duration: 0.2 }}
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
                                className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors text-base"
                                onClick={(e) => handleUpdateCount(type.id, -1, e)}
                                disabled={count <= 1}
                              >
                                −
                              </button>
                              <span className="w-6 text-center text-sm font-semibold">
                                {count}
                              </span>
                              <button
                                className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors text-base"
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
                Select at least one output type above
              </p>
            )}
          </section>

          {/* Spacer for sticky bar */}
          <div className="h-4" />
        </div>
      </div>

      {/* Sticky generate bar */}
      <div className="border-t border-border/50 bg-card/90 backdrop-blur-md px-8 py-4 flex items-center justify-between gap-6 sticky bottom-0 z-20">
        <div className="flex-1 min-w-0">
          {!isReady ? (
            <div className="flex flex-col gap-0.5">
              {missingReasons.map((reason) => (
                <p key={reason} className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-muted-foreground/50 shrink-0" />
                  {reason}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Ready to generate{" "}
              <span className="font-semibold text-foreground">
                {totalOutputs} {totalOutputs === 1 ? "piece" : "pieces"} of content
              </span>{" "}
              for <span className="font-semibold text-foreground">{project.name}</span>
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
