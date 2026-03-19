import { useState, useEffect, useCallback, useRef } from "react";
import {
  Project,
  ContentOutputType,
  GenerateContentBodyLanguage,
  GenerateContentBodyCtaPreset,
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
  Mic,
  MicOff,
  Paperclip,
  X,
  FileText,
  ImageIcon,
  Upload,
  Package2,
  Zap,
  LayoutTemplate,
  Layers,
  Lock,
  ArrowRight,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from "framer-motion";
import { useProjectFiles } from "@/hooks/use-project-files";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { useI18n } from "@/i18n/use-i18n";
import { useAuth } from "@/hooks/use-auth";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const OUTPUT_TYPES = [
  { id: "content_pack", label: "Content Pack", icon: Package2, noVariations: true, description: "All formats in one output" },
  { id: "linkedin_angles", label: "3 Angles", icon: Layers, noVariations: true, description: "Insight · Contrarian · Practical" },
  { id: "linkedin_post", label: "LinkedIn", icon: Linkedin, noVariations: false, description: null },
  { id: "x_post", label: "X Post", icon: Twitter, noVariations: false, description: null },
  { id: "instagram_caption", label: "Instagram", icon: Instagram, noVariations: false, description: null },
  { id: "facebook_post", label: "Facebook", icon: Facebook, noVariations: false, description: null },
  { id: "presentation_outline", label: "Presentation", icon: Presentation, noVariations: false, description: null },
] as const;

interface Template {
  id: string;
  label: string;
  description: string;
  detail: string;
  icon: React.ElementType;
  selectedOutputs: Record<string, number>;
  ctaPreset: GenerateContentBodyCtaPreset | null;
}

const TEMPLATES: Template[] = [
  {
    id: "linkedin_post",
    label: "LinkedIn Post",
    description: "1 polished post",
    detail: "Hook → insight → punchline",
    icon: Linkedin,
    selectedOutputs: { linkedin_post: 1 },
    ctaPreset: null,
  },
  {
    id: "linkedin_angles",
    label: "3 Angles",
    description: "One idea, 3 takes",
    detail: "Insight · Contrarian · Practical",
    icon: Layers,
    selectedOutputs: { linkedin_angles: 1 },
    ctaPreset: null,
  },
  {
    id: "content_pack",
    label: "Content Pack",
    description: "All formats",
    detail: "LinkedIn + short posts + slides + visual brief",
    icon: Package2,
    selectedOutputs: { content_pack: 1 },
    ctaPreset: null,
  },
  {
    id: "quick_post",
    label: "Quick Post",
    description: "Short & fast",
    detail: "1 X post, minimal structure",
    icon: Zap,
    selectedOutputs: { x_post: 1 },
    ctaPreset: null,
  },
];

const CTA_PRESETS: Array<{
  id: GenerateContentBodyCtaPreset;
  label: string;
  description: string;
}> = [
  {
    id: "reflective",
    label: "Reflective",
    description: "Makes the reader sit with something. No CTA — just weight.",
  },
  {
    id: "challenging",
    label: "Challenging",
    description: "Pushes an assumption they haven't examined. Ends with tension.",
  },
  {
    id: "subtle_authority",
    label: "Subtle authority",
    description: "Quiet invitation. The obvious next step for someone who gets it.",
  },
];

interface FormState {
  inputText: string;
  language: GenerateContentBodyLanguage;
  ctaPreset: GenerateContentBodyCtaPreset | null;
  selectedOutputs: Record<string, number>;
  templateId: string | null;
}

const DEFAULT_STATE: FormState = {
  inputText: "",
  language: "english",
  ctaPreset: null,
  selectedOutputs: { linkedin_post: 1 },
  templateId: "linkedin_post",
};

interface GeneratorFormProps {
  project: Project;
  onGenerate: (data: {
    inputText: string;
    language: GenerateContentBodyLanguage;
    ctaPreset: GenerateContentBodyCtaPreset | null;
    outputs: ContentOutputRequest[];
  }) => void;
  isGenerating: boolean;
  demoInputText?: string;
}

function loadFormState(projectId: number, demoInputText?: string): FormState {
  try {
    const saved = localStorage.getItem(`ce-form-${projectId}`);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<FormState>;
      if (!parsed.inputText && demoInputText) {
        return { ...DEFAULT_STATE, ...parsed, inputText: demoInputText };
      }
      return { ...DEFAULT_STATE, ...parsed };
    }
  } catch {}
  return { ...DEFAULT_STATE, inputText: demoInputText ?? "" };
}

function saveFormState(projectId: number, state: FormState) {
  try {
    localStorage.setItem(`ce-form-${projectId}`, JSON.stringify(state));
  } catch {}
}

function StepBadge({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      className={cn(
        "w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 transition-colors",
        done
          ? "bg-brand text-brand-foreground"
          : "bg-muted text-muted-foreground border border-border"
      )}
    >
      {done ? <Check className="w-3 h-3" /> : n}
    </span>
  );
}

const ROLE_PLACEHOLDERS: Record<string, string> = {
  recruiter: "Paste a job description, candidate brief, or hiring update…",
  consultant: "Paste case study notes, project insights, or client feedback…",
  coach: "Paste session notes, key frameworks, client wins, or content ideas…",
  founder: "Paste your announcement, company update, pitch notes, or founder reflection…",
  webshop: "Paste a product description, launch notes, or campaign brief…",
};

function getRolePlaceholder(fallback: string): string {
  try {
    const role = localStorage.getItem("ce-user-role");
    if (role && ROLE_PLACEHOLDERS[role]) return ROLE_PLACEHOLDERS[role];
  } catch {}
  return fallback;
}

export function GeneratorForm({ project, onGenerate, isGenerating, demoInputText }: GeneratorFormProps) {
  const { t } = useI18n();
  const { user } = useAuth();
  const tier = user?.tier ?? "trial";
  const generationsUsed = user?.generationsUsed ?? 0;
  const trialLeft = Math.max(0, 5 - generationsUsed);
  const limitedLeft = Math.max(0, 10 - generationsUsed);

  const [state, setState] = useState<FormState>(() => loadFormState(project.id, demoInputText));
  const { inputText, language, ctaPreset, selectedOutputs, templateId } = state;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { files, isUploading, upload, remove } = useProjectFiles(project.id);

  const isDemo = !!demoInputText && inputText.length > 0 && inputText === demoInputText;

  useEffect(() => { setState(loadFormState(project.id, demoInputText)); }, [project.id]);

  // When demo text arrives (role selected after project loads), inject it if textarea is still empty
  useEffect(() => {
    if (demoInputText) {
      setState((s) => s.inputText ? s : { ...s, inputText: demoInputText });
    }
  }, [demoInputText]);
  useEffect(() => { saveFormState(project.id, state); }, [project.id, state]);

  const appendTranscript = useCallback((text: string) => {
    setState((s) => ({
      ...s,
      inputText: s.inputText ? s.inputText + " " + text : text,
    }));
  }, []);

  const { isListening, isSupported: speechSupported, toggle: toggleSpeech } =
    useSpeechRecognition(appendTranscript);

  const setInputText = useCallback((text: string) =>
    setState((s) => ({ ...s, inputText: text })), []);

  const setLanguage = useCallback((lang: GenerateContentBodyLanguage) =>
    setState((s) => ({ ...s, language: lang })), []);

  const setCtaPreset = useCallback((preset: GenerateContentBodyCtaPreset | null) =>
    setState((s) => ({ ...s, ctaPreset: s.ctaPreset === preset ? null : preset })), []);

  const handleToggleOutput = useCallback((typeId: string) => {
    setState((s) => {
      const next = { ...s.selectedOutputs };
      if (next[typeId]) delete next[typeId];
      else next[typeId] = 1;
      return { ...s, selectedOutputs: next, templateId: null };
    });
  }, []);

  const handleUpdateCount = useCallback((typeId: string, delta: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setState((s) => {
      const cur = s.selectedOutputs[typeId] ?? 1;
      const next = cur + delta;
      if (next < 1 || next > 10) return s;
      return { ...s, selectedOutputs: { ...s.selectedOutputs, [typeId]: next }, templateId: null };
    });
  }, []);

  const applyTemplate = useCallback((template: Template) => {
    setState((s) => ({
      ...s,
      selectedOutputs: template.selectedOutputs,
      ctaPreset: template.ctaPreset,
      templateId: template.id,
    }));
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await upload(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const hasText = inputText.trim().length > 10;
  const hasOutputs = Object.keys(selectedOutputs).length > 0;
  const isReady = hasText && hasOutputs;
  const totalOutputs = Object.values(selectedOutputs).reduce((a, b) => a + b, 0);

  const missingReasons: string[] = [];
  if (!hasText) missingReasons.push("Add source text (min 10 characters)");
  if (!hasOutputs) missingReasons.push("Select at least one output type");

  const handleSubmit = () => {
    if (!isReady) return;
    onGenerate({
      inputText,
      language,
      ctaPreset,
      outputs: Object.entries(selectedOutputs).map(([type, count]) => ({
        type: type as ContentOutputType,
        count,
      })),
    });
  };

  function fileIcon(mime: string) {
    if (mime.startsWith("image/")) return <ImageIcon className="w-3.5 h-3.5" />;
    return <FileText className="w-3.5 h-3.5" />;
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Project header */}
      <div className="px-6 py-3 border-b border-border/50 bg-card/60 shrink-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-bold text-sm">{project.name}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold uppercase tracking-wide border border-primary/15">
            Active
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
          {project.toneOfVoice && (
            <span className="text-[11px] text-muted-foreground leading-snug">
              <span className="text-foreground/40 font-medium mr-1">Voice</span>
              {project.toneOfVoice.split(/[.,\n]/)[0].trim().slice(0, 60)}
            </span>
          )}
          {project.audience && (
            <span className="text-[11px] text-muted-foreground leading-snug">
              <span className="text-foreground/40 font-medium mr-1">Audience</span>
              {project.audience.split(/[.,\n]/)[0].trim().slice(0, 55)}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-6 max-w-2xl divide-y divide-border/40 [&>section]:py-6 [&>section:first-child]:pt-0">

          {/* ── Templates ── */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <LayoutTemplate className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                Templates
              </span>
              {templateId === null && (
                <span className="text-[10px] text-muted-foreground/50 bg-muted rounded px-1.5 py-0.5 font-medium">
                  Custom
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TEMPLATES.map((tpl) => {
                const Icon = tpl.icon;
                const active = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={cn(
                      "relative flex flex-col gap-1.5 p-3 rounded-xl border text-left transition-all",
                      active
                        ? "border-primary bg-primary/[0.06] shadow-sm"
                        : "border-border/60 bg-card hover:border-primary/40 hover:bg-muted/30"
                    )}
                  >
                    {active && (
                      <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-primary-foreground" />
                      </span>
                    )}
                    <div className={cn(
                      "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                      active ? "bg-primary/15" : "bg-muted"
                    )}>
                      <Icon className={cn("w-3.5 h-3.5", active ? "text-primary" : "text-muted-foreground")} />
                    </div>
                    <div className="min-w-0 pr-4">
                      <p className={cn("text-xs font-semibold leading-tight", active ? "text-foreground" : "text-foreground/80")}>
                        {tpl.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">
                        {tpl.detail}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Step 1: Source text ── */}
          <section>
            <div className="flex items-center gap-2 mb-1">
              <StepBadge n={1} done={hasText} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
                {t.form.steps.sourceText}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3 ml-7 leading-relaxed">
              {t.form.steps.sourceTextHint}
            </p>

            {isDemo && (
              <div className="flex items-center gap-2 mb-2 ml-7">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-highlight bg-highlight/10 border border-highlight/20 rounded-full px-2.5 py-0.5">
                  {t.form.demoLabel}
                </span>
                <span className="text-[11px] text-muted-foreground">{t.form.demoNote}</span>
              </div>
            )}

            <div className="relative">
              <Textarea
                placeholder={getRolePlaceholder(t.form.steps.sourceTextPlaceholder)}
                className="min-h-[260px] text-sm leading-relaxed p-4 pr-12 bg-card border-border/60 focus-visible:ring-brand/20 focus-visible:border-brand/40 rounded-xl resize-y"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />

              {/* Voice input button */}
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleSpeech}
                  title={isListening ? "Stop recording" : "Record voice"}
                  className={cn(
                    "absolute top-3 right-3 w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                    isListening
                      ? "bg-red-500 text-white animate-pulse shadow-md"
                      : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                  )}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between mt-2">
              {inputText.length > 0 && !hasText ? (
                <p className="text-xs text-amber-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {inputText.trim().length}/10 characters minimum
                </p>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {inputText.length > 0 ? `${inputText.length} characters` : ""}
                </span>
              )}
              {isListening && (
                <span className="text-xs text-red-500 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  {t.form.recording}
                </span>
              )}
            </div>
          </section>

          {/* ── Step 2: Language ── */}
          <section>
            <div className="flex items-center gap-2 mb-1">
              <StepBadge n={2} done={true} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
                {t.form.steps.language}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3 ml-7 leading-relaxed">
              {t.form.steps.languageHint}
            </p>
            <div className="flex gap-2">
              {(["english", "danish", "both"] as const).map((lang) => (
                <button
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={cn(
                    "px-5 py-2 rounded-lg text-sm font-medium transition-all border",
                    language === lang
                      ? "bg-brand text-brand-foreground border-brand shadow-sm"
                      : "bg-card text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground"
                  )}
                >
                  {t.form.steps.languageOptions[lang]}
                </button>
              ))}
            </div>
            {language === "both" && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t.form.steps.bothHint}
              </p>
            )}
          </section>

          {/* ── Step 3: CTA Style ── */}
          <section>
            <div className="flex items-center gap-2 mb-1">
              <StepBadge n={3} done={ctaPreset !== null} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
                Closing style
              </span>
              <span className="text-xs text-muted-foreground normal-case font-normal tracking-normal ml-1">
                optional · overrides brand default
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3 ml-7 leading-relaxed">
              How should this content end? Leave blank to use the brand's default CTA style.
            </p>
            <div className="space-y-2 ml-0">
              {CTA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setCtaPreset(preset.id)}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-xl border transition-all",
                    ctaPreset === preset.id
                      ? "border-brand/40 bg-brand-muted shadow-sm"
                      : "border-border/60 bg-card hover:border-brand/20 hover:bg-muted/30"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                      ctaPreset === preset.id
                        ? "border-brand bg-brand"
                        : "border-muted-foreground/30"
                    )}>
                      {ctaPreset === preset.id && (
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      )}
                    </div>
                    <span className={cn(
                      "text-sm font-semibold",
                      ctaPreset === preset.id ? "text-foreground" : "text-muted-foreground"
                    )}>
                      {preset.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 ml-6 leading-relaxed">
                    {preset.description}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* ── Step 4: Output types ── */}
          <section>
            <div className="flex items-center gap-2 mb-1">
              <StepBadge n={4} done={hasOutputs} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
                {t.form.steps.outputTypes}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3 ml-7 leading-relaxed">
              {t.form.steps.outputTypesHint}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                        ? "border-brand/40 bg-brand-muted shadow-sm"
                        : "border-border/60 bg-card hover:border-brand/30 hover:bg-brand-muted/40"
                    )}
                  >
                    <div className="flex items-center gap-3 p-3">
                      <div className={cn(
                        "w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors",
                        isSelected ? "bg-brand border-brand text-brand-foreground" : "border-muted-foreground/30"
                      )}>
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                      <Icon className={cn("w-4 h-4 shrink-0", isSelected ? "text-brand" : "text-muted-foreground")} />
                      <div className="min-w-0">
                        <span className={cn("text-sm font-medium block", isSelected ? "text-foreground" : "text-muted-foreground")}>
                          {type.label}
                        </span>
                        {type.description && (
                          <span className={cn("text-[10px] leading-none", isSelected ? "text-brand/70" : "text-muted-foreground/60")}>
                            {type.description}
                          </span>
                        )}
                      </div>
                    </div>

                    <AnimatePresence>
                      {isSelected && !type.noVariations && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.15 }}
                          className="overflow-hidden"
                        >
                          <div
                            className="mx-3 mb-3 pt-2 border-t border-primary/10 flex items-center justify-between"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="text-xs text-muted-foreground">{t.form.steps.variations}</span>
                            <div className="flex items-center gap-1 bg-background border border-border/60 rounded-lg overflow-hidden">
                              <button
                                className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors"
                                onClick={(e) => handleUpdateCount(type.id, -1, e)}
                                disabled={count <= 1}
                              >−</button>
                              <span className="w-6 text-center text-sm font-semibold">{count}</span>
                              <button
                                className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:bg-muted disabled:opacity-30 transition-colors"
                                onClick={(e) => handleUpdateCount(type.id, +1, e)}
                                disabled={count >= 10}
                              >+</button>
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
              <p className="mt-2 text-xs text-muted-foreground flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Select at least one output type
              </p>
            )}
          </section>

          {/* ── Step 5: Reference files ── */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <StepBadge n={5} done={files.length > 0} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
                Reference files
              </span>
              <span className="text-xs text-muted-foreground normal-case font-normal tracking-normal ml-1">
                optional
              </span>
            </div>

            <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
              Upload PDFs, text files, or images to give the AI additional brand context — case studies, tone guides, past content examples.
            </p>

            {/* Existing files */}
            {files.length > 0 && (
              <div className="space-y-1.5 mb-3">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-2 px-3 py-2 bg-card border border-border/60 rounded-lg text-sm"
                  >
                    <span className="text-muted-foreground shrink-0">
                      {fileIcon(file.mimeType)}
                    </span>
                    <span className="flex-1 truncate text-xs font-medium text-foreground/80">
                      {file.filename}
                    </span>
                    {file.hasText && (
                      <span className="text-[10px] text-green-600 bg-green-50 rounded px-1.5 py-0.5 font-medium shrink-0">
                        indexed
                      </span>
                    )}
                    <button
                      onClick={() => remove(file.id)}
                      className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors shrink-0 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Upload button */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="flex items-center gap-2 px-4 py-2.5 border border-dashed border-border/80 rounded-xl text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground hover:bg-muted/30 transition-all w-full justify-center disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Upload className="w-4 h-4 animate-bounce" />
                  Uploading…
                </>
              ) : (
                <>
                  <Paperclip className="w-4 h-4" />
                  Upload PDF, image, or text file
                </>
              )}
            </button>
          </section>

          <div className="h-2" />
        </div>
      </div>

      {/* Trial status banner (limited mode) */}
      {tier === "limited" && (
        <div className="border-t border-upgrade-border bg-upgrade-muted/60 px-6 py-2.5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-upgrade shrink-0" />
            <p className="text-xs text-foreground font-medium">
              Limited mode — {limitedLeft} {limitedLeft === 1 ? "use" : "uses"} left
              <span className="text-muted-foreground font-normal ml-1">
                · export &amp; copy disabled
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.open("mailto:upgrade@contentengine.app?subject=Upgrade%20Content%20Engine", "_blank")}
            className="text-xs font-semibold text-upgrade hover:text-upgrade/80 flex items-center gap-1 shrink-0 transition-colors"
          >
            Upgrade <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Sticky generate bar */}
      {tier === "locked" ? (
        <div className="border-t border-upgrade-border/50 bg-upgrade-muted/40 backdrop-blur-md px-6 py-5 shrink-0">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-upgrade-muted border border-upgrade-border flex items-center justify-center shrink-0">
              <Lock className="w-4.5 h-4.5 text-upgrade" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">Trial complete</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                You've used all 10 trial generations. Upgrade to continue.
              </p>
            </div>
            <Button
              size="sm"
              className="shrink-0 gap-1.5 bg-upgrade text-upgrade-foreground border-upgrade hover:bg-upgrade/90"
              onClick={() => window.open("mailto:upgrade@contentengine.app?subject=Upgrade%20Content%20Engine", "_blank")}
            >
              Upgrade <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="border-t border-border/50 bg-card/90 backdrop-blur-md px-6 py-4 flex items-center justify-between gap-6 shrink-0">
          <div className="flex-1 min-w-0">
            {!isReady ? (
              <div className="flex flex-col gap-0.5">
                {missingReasons.map((r) => (
                  <p key={r} className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/40 shrink-0" />
                    {r}
                  </p>
                ))}
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="text-xs text-muted-foreground">
                  Ready to generate{" "}
                  <span className="font-semibold text-foreground">
                    {totalOutputs} {totalOutputs === 1 ? "piece" : "pieces"}
                  </span>{" "}
                  for <span className="font-semibold text-foreground">{project.name}</span>
                  {files.length > 0 && (
                    <span className="ml-1 text-muted-foreground">
                      · {files.length} reference {files.length === 1 ? "file" : "files"}
                    </span>
                  )}
                </p>
                {tier === "trial" && (
                  <p className="text-[11px] text-muted-foreground/70">
                    {trialLeft > 0
                      ? `${generationsUsed} of 5 full ${generationsUsed === 1 ? "generation" : "generations"} used · ${trialLeft} remaining`
                      : "Last full generation — limited mode starts after this"}
                  </p>
                )}
              </div>
            )}
          </div>

          <Button
            size="lg"
            disabled={!isReady || isGenerating}
            onClick={handleSubmit}
            className={cn(
              "shrink-0 rounded-xl px-7 h-12 font-semibold text-sm transition-all duration-200",
              isReady && !isGenerating
                ? "bg-brand text-brand-foreground shadow-md hover:bg-brand/90 hover:shadow-lg hover:-translate-y-0.5 border-0"
                : "opacity-50 cursor-not-allowed"
            )}
          >
            {isGenerating ? (
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 animate-pulse" />
                {t.form.generating}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                {t.form.generate}
              </span>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
