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
  Info,
  Lock,
  ArrowRight,
  Users,
  Target,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from "framer-motion";
import { useProjectFiles } from "@/hooks/use-project-files";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { useI18n } from "@/i18n/use-i18n";
import { useAuth } from "@/hooks/use-auth";
import { BrainpoolingPanel } from "@/components/brainpooling-panel";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function InfoPopover({ content }: { content: string }) {
  const [open, setOpen] = useState(false);
  const lines = content.split('\n');
  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        className="w-5 h-5 rounded-full bg-muted/70 hover:bg-muted text-muted-foreground/50 hover:text-muted-foreground flex items-center justify-center transition-colors shrink-0"
        aria-label="Info"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 top-7 z-50 w-72 px-4 py-3.5 bg-card border border-border/60 rounded-2xl shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-3 right-3 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div className="space-y-1.5 text-xs text-muted-foreground leading-relaxed pr-4">
              {lines.map((line, i) => line ? <p key={i}>{line}</p> : <div key={i} className="h-1" />)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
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
  icon: React.ElementType;
  selectedOutputs: Record<string, number>;
  ctaPreset: GenerateContentBodyCtaPreset | null;
}

const TEMPLATES: Template[] = [
  { id: "linkedin_post", icon: Linkedin, selectedOutputs: { linkedin_post: 1 }, ctaPreset: null },
  { id: "linkedin_angles", icon: Layers, selectedOutputs: { linkedin_angles: 1 }, ctaPreset: null },
  { id: "content_pack", icon: Package2, selectedOutputs: { content_pack: 1 }, ctaPreset: null },
  { id: "quick_post", icon: Zap, selectedOutputs: { x_post: 1 }, ctaPreset: null },
];

const TEMPLATE_LABELS: Record<string, string> = {
  linkedin_post: "LinkedIn Post",
  linkedin_angles: "",
  content_pack: "Content Pack",
  quick_post: "",
};

interface TemplateCustom {
  selectedOutputs: Record<string, number>;
  ctaPreset: GenerateContentBodyCtaPreset | null;
  language: GenerateContentBodyLanguage;
}

function tplKey(id: string) { return `ce-tpl-custom-${id}`; }
function loadTemplateCustom(id: string): TemplateCustom | null {
  try { const raw = localStorage.getItem(tplKey(id)); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function saveTemplateCustom(id: string, data: TemplateCustom) {
  try { localStorage.setItem(tplKey(id), JSON.stringify(data)); } catch {}
}
function clearTemplateCustom(id: string) {
  try { localStorage.removeItem(tplKey(id)); } catch {}
}

const CTA_PRESET_IDS: GenerateContentBodyCtaPreset[] = ["reflective", "challenging", "subtle_authority"];

interface FormState {
  inputText: string;
  language: GenerateContentBodyLanguage;
  ctaPreset: GenerateContentBodyCtaPreset | null;
  selectedOutputs: Record<string, number>;
  templateId: string | null;
  audienceChips: string[];
  audienceCustom: string;
  problemText: string;
}

const DEFAULT_STATE: FormState = {
  inputText: "",
  language: "danish",
  ctaPreset: null,
  selectedOutputs: { linkedin_post: 1 },
  templateId: "linkedin_post",
  audienceChips: [],
  audienceCustom: "",
  problemText: "",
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
  const { inputText, language, ctaPreset, selectedOutputs, templateId, audienceChips, audienceCustom, problemText } = state;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showRefInfo, setShowRefInfo] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState(0);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const { files, isUploading, upload, remove } = useProjectFiles(project.id);

  useEffect(() => {
    if (!isGenerating) { setLoadingPhase(0); return; }
    const phases = t.form.generatingPhases;
    const id = setInterval(() => setLoadingPhase((p) => (p + 1) % phases.length), 2200);
    return () => clearInterval(id);
  }, [isGenerating, t.form.generatingPhases]);

  const isDemo = !!demoInputText && inputText.length > 0 && inputText === demoInputText;

  useEffect(() => { setState(loadFormState(project.id, demoInputText)); }, [project.id]);

  // When demo text arrives (role selected after project loads), inject it if textarea is still empty
  useEffect(() => {
    if (demoInputText) {
      setState((s) => s.inputText ? s : { ...s, inputText: demoInputText });
    }
  }, [demoInputText]);
  useEffect(() => { saveFormState(project.id, state); }, [project.id, state]);

  // Auto-save template customizations with debounce
  useEffect(() => {
    if (!templateId) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSavedFeedback(false);
    saveTimerRef.current = setTimeout(() => {
      saveTemplateCustom(templateId, { selectedOutputs, ctaPreset, language });
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
    }, 900);
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [templateId, selectedOutputs, ctaPreset, language]);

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

  const toggleAudienceChip = useCallback((chip: string) =>
    setState((s) => ({
      ...s,
      audienceChips: s.audienceChips.includes(chip)
        ? s.audienceChips.filter((c) => c !== chip)
        : [...s.audienceChips, chip],
    })), []);

  const setAudienceCustom = useCallback((text: string) =>
    setState((s) => ({ ...s, audienceCustom: text })), []);

  const setProblemText = useCallback((text: string) =>
    setState((s) => ({ ...s, problemText: text })), []);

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
    const custom = loadTemplateCustom(template.id);
    setState((s) => ({
      ...s,
      selectedOutputs: custom ? custom.selectedOutputs : template.selectedOutputs,
      ctaPreset: custom ? custom.ctaPreset : template.ctaPreset,
      language: custom ? custom.language : s.language,
      templateId: template.id,
    }));
  }, []);

  const resetTemplate = useCallback(() => {
    if (!templateId) return;
    const template = TEMPLATES.find((t) => t.id === templateId);
    if (!template) return;
    clearTemplateCustom(templateId);
    setSavedFeedback(false);
    setState((s) => ({
      ...s,
      selectedOutputs: template.selectedOutputs,
      ctaPreset: template.ctaPreset,
      language: DEFAULT_STATE.language,
    }));
  }, [templateId]);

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

  // Progressive-focus guidance: which step the user should act on next
  const activeStep = !hasText ? 1 : !hasOutputs ? 4 : 5;

  function stepClass(n: number, done: boolean): string {
    if (activeStep === n) return "transition-all duration-500";
    if (!hasText && n > 1) return "opacity-20 pointer-events-none select-none transition-all duration-500";
    if (done) return "opacity-50 hover:opacity-70 transition-all duration-500 cursor-pointer";
    return "opacity-65 transition-all duration-500";
  }

  const handleSubmit = () => {
    if (!isReady) return;
    const contextParts: string[] = [];
    const audienceParts = [...audienceChips, ...(audienceCustom.trim() ? [audienceCustom.trim()] : [])];
    if (audienceParts.length > 0) {
      contextParts.push(`${t.form.contextAudienceLabel}: ${audienceParts.join(', ')}`);
    }
    if (problemText.trim()) {
      contextParts.push(`${t.form.contextProblemLabel}: ${problemText.trim()}`);
    }
    const finalInputText = contextParts.length > 0
      ? contextParts.join('\n') + '\n\n' + inputText
      : inputText;
    onGenerate({
      inputText: finalInputText,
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
      <div className="px-6 py-4 border-b border-border/40 bg-card/80 shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm">{project.name}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand/10 text-brand font-semibold uppercase tracking-wide border border-brand/20">
            {t.form.activeBadge}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-6 max-w-2xl divide-y divide-border/30 [&>section]:py-8 [&>section:first-child]:pt-0">

          {/* ── Templates ── */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <LayoutTemplate className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest flex-1">
                {t.form.templates}
              </span>
              {/* Saved feedback */}
              <AnimatePresence>
                {savedFeedback && templateId && (
                  <motion.span
                    key="saved"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                    className="text-[11px] font-semibold text-green-600 bg-green-50 border border-green-200 rounded-full px-2.5 py-0.5"
                  >
                    {t.form.templateSaved}
                  </motion.span>
                )}
              </AnimatePresence>
              {/* Reset button — always visible when template is active */}
              {templateId && (
                <button
                  type="button"
                  onClick={resetTemplate}
                  className="text-[11px] font-medium text-muted-foreground/60 hover:text-foreground bg-muted/60 hover:bg-muted border border-border/50 rounded-full px-2.5 py-1 transition-colors"
                >
                  {t.form.templateReset}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {TEMPLATES.map((tpl) => {
                const Icon = tpl.icon;
                const active = templateId === tpl.id;
                const tplData = t.form.templates_data[tpl.id as keyof typeof t.form.templates_data];
                const tplLabel = TEMPLATE_LABELS[tpl.id] || ("label" in tplData ? (tplData as { label: string }).label : tpl.id);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={cn(
                      "relative flex flex-col gap-1.5 p-3 rounded-2xl border text-left transition-all duration-150",
                      active
                        ? "border-brand/50 bg-brand/[0.07] shadow-sm"
                        : "border-border/60 bg-card hover:border-brand/30 hover:bg-brand/[0.03] hover:shadow-sm"
                    )}
                  >
                    {active && (
                      <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-brand flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-brand-foreground" />
                      </span>
                    )}
                    <div className={cn(
                      "w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                      active ? "bg-brand/20" : "bg-muted/70"
                    )}>
                      <Icon className={cn("w-3.5 h-3.5", active ? "text-brand" : "text-muted-foreground")} />
                    </div>
                    <div className="min-w-0 pr-4">
                      <p className={cn("text-xs font-semibold leading-tight", active ? "text-foreground" : "text-foreground/80")}>
                        {tplLabel}
                      </p>
                      <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">
                        {tplData.detail}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Brainpooling ── */}
          <section>
            <BrainpoolingPanel projectId={project.id} />
          </section>

          {/* ── Audience (Målgruppe) ── */}
          <section>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-5 h-5 rounded-md bg-brand/10 flex items-center justify-center shrink-0">
                <Users className="w-3 h-3 text-brand" />
              </div>
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest flex-1">
                {t.form.steps.audience}
              </span>
              <InfoPopover content={t.form.steps.audienceInfo} />
            </div>
            <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
              {t.form.steps.audienceHint}
            </p>
            <div className="flex flex-wrap gap-2 mb-3">
              {t.form.audienceChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => toggleAudienceChip(chip)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-150",
                    audienceChips.includes(chip)
                      ? "bg-brand text-brand-foreground border-brand shadow-sm"
                      : "bg-card text-foreground/65 border-border/60 hover:border-brand/40 hover:text-foreground hover:bg-brand/[0.04]"
                  )}
                >
                  {chip}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder={t.form.steps.audiencePlaceholder}
              value={audienceCustom}
              onChange={(e) => setAudienceCustom(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-border/60 bg-card text-sm placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand/60 transition-all shadow-sm"
            />
          </section>

          {/* ── Problem ── */}
          <section>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-5 h-5 rounded-md bg-brand/10 flex items-center justify-center shrink-0">
                <Target className="w-3 h-3 text-brand" />
              </div>
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest flex-1">
                {t.form.steps.problem}
              </span>
              <InfoPopover content={t.form.steps.problemInfo} />
            </div>
            <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
              {t.form.steps.problemHint}
            </p>
            <Textarea
              placeholder={t.form.steps.problemPlaceholder}
              className="min-h-[80px] text-sm leading-relaxed p-4 bg-card border-border/60 focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:border-brand/60 rounded-2xl resize-y shadow-sm transition-shadow duration-200 placeholder:text-muted-foreground/40"
              value={problemText}
              onChange={(e) => setProblemText(e.target.value)}
            />
          </section>

          {/* ── Step 1: Source text ── */}
          <section className={stepClass(1, hasText)}>
            <div className="flex items-center gap-2 mb-2">
              <StepBadge n={1} done={hasText} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest flex-1">
                {t.form.steps.sourceText}
              </span>
              {isDemo && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-highlight bg-highlight/10 border border-highlight/20 rounded-full px-2.5 py-0.5">
                  {t.form.demoLabel}
                </span>
              )}
              <InfoPopover content={t.form.steps.sourceTextHint} />
            </div>
            <p className="text-xs text-muted-foreground mb-3 ml-7 leading-relaxed">
              {t.form.sourceTextMicrocopy}
            </p>

            {/* Voice button — prominent mic button above textarea */}
            {speechSupported && (
              <button
                type="button"
                onClick={toggleSpeech}
                className={cn(
                  "group flex items-center justify-center gap-2.5 w-full px-5 py-3.5 rounded-2xl text-sm font-semibold border-2 transition-all duration-200 mb-3 shadow-sm",
                  isListening
                    ? "bg-red-500 text-white border-red-400 shadow-red-100 shadow-md animate-pulse"
                    : "bg-card text-foreground/70 border-border/70 hover:border-brand hover:text-brand hover:bg-brand/[0.04] hover:shadow-brand/10 hover:shadow-md"
                )}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-5 h-5" />
                    <span>{t.form.stopRecording}</span>
                    <span className="text-xs font-normal opacity-75">· {t.form.recording}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    <span>{t.form.recordVoice}</span>
                  </>
                )}
              </button>
            )}

            <Textarea
              placeholder={getRolePlaceholder(t.form.steps.sourceTextPlaceholder)}
              className="min-h-[240px] text-sm leading-relaxed p-4 bg-card border-border/60 focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:border-brand/60 rounded-2xl resize-y shadow-sm transition-shadow duration-200 placeholder:text-muted-foreground/40"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
            />

            <div className="flex items-center justify-between mt-2">
              <p className="text-[11px] text-muted-foreground/60">
                {t.form.sourceTextSubcopy}
              </p>
              {/* Only show warning when typing but below minimum */}
              {inputText.length > 0 && !hasText && (
                <p className="text-xs text-amber-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {t.form.charsMinimum.replace("{n}", String(inputText.trim().length))}
                </p>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground/40 mt-2 ml-0.5 italic">
              {t.form.systemHint}
            </p>
          </section>

          {/* ── Step 2: Language ── */}
          <section className={stepClass(2, true)}>
            <div className="flex items-center gap-2 mb-1">
              <StepBadge n={2} done={true} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest flex-1">
                {t.form.steps.language}
              </span>
              <InfoPopover content={t.form.steps.languageHint} />
            </div>
            <p className="text-xs text-muted-foreground mb-3 ml-7 leading-relaxed">
              {t.form.steps.languageHint}
            </p>
            {(() => {
              const isDanish = language === "danish" || language === "both";
              const isEnglish = language === "english" || language === "both";
              const toggleDanish = () => {
                if (isDanish && isEnglish) setLanguage("english");
                else if (!isDanish) setLanguage(isEnglish ? "both" : "danish");
              };
              const toggleEnglish = () => {
                if (isEnglish && isDanish) setLanguage("danish");
                else if (!isEnglish) setLanguage(isDanish ? "both" : "english");
              };
              return (
                <div className="flex gap-2">
                  <button
                    onClick={toggleDanish}
                    className={cn(
                      "px-5 py-2 rounded-lg text-sm font-medium transition-all border",
                      isDanish
                        ? "bg-brand text-brand-foreground border-brand shadow-sm"
                        : "bg-card text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {t.form.steps.languageOptions.danish}
                  </button>
                  <button
                    onClick={toggleEnglish}
                    className={cn(
                      "px-5 py-2 rounded-lg text-sm font-medium transition-all border",
                      isEnglish
                        ? "bg-brand text-brand-foreground border-brand shadow-sm"
                        : "bg-card text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {t.form.steps.languageOptions.english}
                  </button>
                </div>
              );
            })()}
            {language === "both" && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t.form.steps.bothHint}
              </p>
            )}
          </section>

          {/* ── Step 3: CTA Style ── */}
          <section className={stepClass(3, ctaPreset !== null)}>
            <div className="flex items-center gap-2 mb-1">
              <StepBadge n={3} done={ctaPreset !== null} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest flex-1">
                {t.form.steps.closingStyle}
              </span>
              <span className="text-xs text-muted-foreground normal-case font-normal tracking-normal">
                {t.form.steps.closingStyleBadge}
              </span>
              <InfoPopover content={t.form.steps.closingStyleInfo} />
            </div>
            <p className="text-xs text-muted-foreground mb-3 ml-7 leading-relaxed">
              {t.form.steps.closingStyleHint}
            </p>
            <div className="space-y-2 ml-0">
              {CTA_PRESET_IDS.map((presetId) => {
                const presetData = t.form.ctaPresets[presetId];
                return (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() => setCtaPreset(presetId)}
                    className={cn(
                      "w-full text-left px-4 py-3 rounded-2xl border transition-all duration-150",
                      ctaPreset === presetId
                        ? "border-brand/50 bg-brand/[0.07] shadow-sm"
                        : "border-border/60 bg-card hover:border-brand/25 hover:bg-brand/[0.03]"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                        ctaPreset === presetId
                          ? "border-brand bg-brand"
                          : "border-muted-foreground/30"
                      )}>
                        {ctaPreset === presetId && (
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </div>
                      <span className={cn(
                        "text-sm font-semibold",
                        ctaPreset === presetId ? "text-foreground" : "text-muted-foreground"
                      )}>
                        {presetData.label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 ml-6 leading-relaxed">
                      {presetData.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Step 4: Output types ── */}
          <section className={stepClass(4, hasOutputs)}>
            <div className="flex items-center gap-2 mb-1">
              <StepBadge n={4} done={hasOutputs} />
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest flex-1">
                {t.form.steps.outputTypes}
              </span>
              <InfoPopover content={t.form.steps.outputTypesInfo} />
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
                      "rounded-2xl border cursor-pointer transition-all duration-150 select-none",
                      isSelected
                        ? "border-brand/50 bg-brand/[0.07] shadow-sm"
                        : "border-border/60 bg-card hover:border-brand/30 hover:bg-brand/[0.03] hover:shadow-sm"
                    )}
                  >
                    <div className="flex items-center gap-3 p-3.5">
                      <div className={cn(
                        "w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all duration-150",
                        isSelected ? "bg-brand border-brand text-brand-foreground shadow-sm" : "border-muted-foreground/25 bg-card"
                      )}>
                        {isSelected && <Check className="w-3 h-3" />}
                      </div>
                      <Icon className={cn("w-4 h-4 shrink-0 transition-colors", isSelected ? "text-brand" : "text-muted-foreground/60")} />
                      <div className="min-w-0">
                        <span className={cn("text-sm font-semibold block transition-colors", isSelected ? "text-foreground" : "text-foreground/70")}>
                          {type.label}
                        </span>
                        {type.description && (
                          <span className={cn("text-[10px] leading-none transition-colors", isSelected ? "text-brand/70" : "text-muted-foreground/50")}>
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
                {t.form.selectOutputHint}
              </p>
            )}
          </section>

          {/* ── Step 5: Reference files ── */}
          <section className={stepClass(5, files.length > 0)}>
            <div className="flex items-start gap-2 mb-2">
              <StepBadge n={5} done={files.length > 0} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-semibold text-foreground/90">
                    {t.form.steps.referenceFiles}
                  </span>
                  <span className="text-xs text-muted-foreground font-normal">
                    · {t.form.steps.closingStyleBadge}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRefInfo((v) => !v)}
                    className="w-4 h-4 rounded-full text-muted-foreground/50 hover:text-muted-foreground transition-colors flex items-center justify-center shrink-0"
                    aria-label={t.form.infoLabel}
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {showRefInfo && (
              <div className="ml-7 mb-3 px-3 py-2.5 bg-muted/50 border border-border/40 rounded-xl text-xs text-muted-foreground leading-relaxed">
                {t.form.steps.referenceFilesHint}
              </div>
            )}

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
                      <span className="text-[10px] text-success bg-success-muted rounded px-1.5 py-0.5 font-medium shrink-0">
                        {t.form.fileIndexed}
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
              className="flex items-center gap-2 px-4 py-3 border-2 border-dashed border-border/60 rounded-2xl text-sm text-muted-foreground hover:border-brand/50 hover:text-brand hover:bg-brand/[0.03] transition-all duration-150 w-full justify-center disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Upload className="w-4 h-4 animate-bounce" />
                  {t.form.uploading}
                </>
              ) : (
                <>
                  <Paperclip className="w-4 h-4" />
                  {t.form.uploadPrompt}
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
              {t.form.limitedModeBanner
                .replace("{left}", String(limitedLeft))
                .replace("{unit}", limitedLeft === 1 ? t.form.limitedUse : t.form.limitedUses)}
              <span className="text-muted-foreground font-normal ml-1">
                · {t.form.limitedExportDisabled}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.open("mailto:upgrade@contentengine.app?subject=Upgrade%20Content%20Engine", "_blank")}
            className="text-xs font-semibold text-upgrade hover:text-upgrade/80 flex items-center gap-1 shrink-0 transition-colors"
          >
            {t.sidebar.upgrade} <ArrowRight className="w-3 h-3" />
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
              <p className="text-sm font-semibold text-foreground">{t.form.trialComplete}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t.form.trialCompleteBody}
              </p>
            </div>
            <Button
              size="sm"
              className="shrink-0 gap-1.5 bg-upgrade text-upgrade-foreground border-upgrade hover:bg-upgrade/90"
              onClick={() => window.open("mailto:upgrade@contentengine.app?subject=Upgrade%20Content%20Engine", "_blank")}
            >
              {t.sidebar.upgrade} <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="border-t border-border/40 bg-card/98 backdrop-blur-md shrink-0 shadow-[0_-4px_16px_rgba(0,0,0,0.05)]">
          <div className="px-6 pt-5 pb-5 space-y-3 max-w-2xl">
          {/* Ghost preview — shown when form not ready yet */}
          {!isReady && !isGenerating && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-muted/60 border border-border/30">
              <Sparkles className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground/50 italic leading-relaxed">
                {t.form.ctaGhostPreview}
              </p>
            </div>
          )}

          {/* Trial usage indicator */}
          {isReady && tier === "trial" && (
            <p className="text-[11px] text-muted-foreground/60 text-center">
              {trialLeft > 0
                ? t.form.generationsUsedOf
                    .replace("{used}", String(generationsUsed))
                    .replace("{unit}", generationsUsed === 1 ? t.form.generation : t.form.generations)
                    .replace("{left}", String(trialLeft))
                : t.form.lastFullGen}
            </p>
          )}

          {/* Main CTA button */}
          <button
            disabled={!isReady || isGenerating}
            onClick={handleSubmit}
            className={cn(
              "w-full rounded-2xl h-14 font-bold text-base transition-all duration-200 flex items-center justify-center gap-2.5",
              isReady && !isGenerating
                ? "bg-brand text-brand-foreground shadow-[0_4px_18px_rgba(37,99,235,0.38)] hover:shadow-[0_6px_24px_rgba(37,99,235,0.45)] hover:-translate-y-0.5 cursor-pointer"
                : isGenerating
                ? "bg-brand text-brand-foreground shadow-[0_4px_18px_rgba(37,99,235,0.28)] cursor-default"
                : "bg-muted text-muted-foreground cursor-not-allowed shadow-none"
            )}
          >
            <Sparkles className={cn("w-5 h-5", isGenerating && "animate-pulse")} />
            {isGenerating
              ? t.form.generatingPhases[loadingPhase]
              : t.form.generate}
          </button>

          {/* Subtext + trust signal */}
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-muted-foreground/60 leading-snug">
              {isReady ? t.form.ctaSubtext : t.form.ctaTrustText}
            </p>
            {isReady && !isGenerating && (
              <span className="text-[11px] text-muted-foreground/50 shrink-0 flex items-center gap-1">
                <Zap className="w-3 h-3" />
                {t.form.ctaSpeedSignal}
              </span>
            )}
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
