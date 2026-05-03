import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  Project,
  ContentOutputType,
  GenerateContentBodyLanguage,
  GenerateContentBodyCtaPreset,
  ContentOutputRequest,
  useListGenerations,
} from "@workspace/api-client-react";
import { useProjectSetup } from "@/components/project-chooser";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sparkles,
  Linkedin,
  Twitter,
  Presentation,
  Facebook,
  Mail,
  Check,
  AlertCircle,
  Mic,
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
  User,
  Briefcase,
  Tag,
  MessageSquare,
  GraduationCap,
  Camera,
  Lightbulb,
  FileType,
  Wand2,
  Languages,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { computeSuggestion } from "@/lib/post-type-suggestion";
import type { Generation } from "@workspace/api-client-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from "framer-motion";
import { useProjectFiles } from "@/hooks/use-project-files";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { AudioWaveform } from "@/components/audio-waveform";
import { useI18n } from "@/i18n/use-i18n";
import { translations } from "@/i18n/translations";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { BrainpoolingPanel } from "@/components/brainpooling-panel";
import { InfoModal } from "@/components/info-modal";
import { useFeaturePriority } from "@/components/feature-priority-modal";
import { MarketContextActiveBadge } from "@/components/market-context-hero";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}


const OUTPUT_TYPES = [
  { id: "content_pack", label: "Content Pack", icon: Package2, noVariations: true, description: "All formats in one output" },
  { id: "linkedin_angles", label: "3 Angles", icon: Layers, noVariations: true, description: "Insight · Contrarian · Practical" },
  { id: "linkedin_post", label: "LinkedIn", icon: Linkedin, noVariations: false, description: null },
  { id: "x_post", label: "X Post", icon: Twitter, noVariations: false, description: null },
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
  try {
    const raw = localStorage.getItem(tplKey(id));
    if (!raw) return null;
    const data = JSON.parse(raw) as TemplateCustom;
    if ((data.language as string) === "both") data.language = "danish";
    return data;
  } catch { return null; }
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
  inputSource?: "demo" | "user";
  language: GenerateContentBodyLanguage;
  ctaPreset: GenerateContentBodyCtaPreset | null;
  selectedOutputs: Record<string, number>;
  templateId: string | null;
  length: number;
  channel: Channel;
}

const DEFAULT_STATE: FormState = {
  inputText: "",
  language: "danish",
  ctaPreset: null,
  selectedOutputs: { linkedin_post: 1 },
  templateId: null,
  length: 850,
  channel: "linkedin",
};

function buildDemoPool(): Set<string> {
  const pool = new Set<string>();
  try {
    for (const loc of Object.values(translations)) {
      const rdt = (loc as { form?: { roleDemoTexts?: Record<string, string> } }).form?.roleDemoTexts;
      if (rdt) for (const v of Object.values(rdt)) pool.add(v);
    }
  } catch {}
  return pool;
}
let DEMO_POOL: Set<string> | null = null;
function isKnownDemo(text: string): boolean {
  if (!DEMO_POOL) DEMO_POOL = buildDemoPool();
  return DEMO_POOL.has(text);
}

type Channel = "linkedin" | "facebook" | "x" | "newsletter";

interface ChannelLengthConfig {
  min: number;
  max: number;
  default: number;
  shortMax: number;
  standardMax: number;
}

const CHANNEL_LENGTH_CONFIG: Record<Channel, ChannelLengthConfig> = {
  linkedin:    { min: 200, max: 3000, default: 850,  shortMax: 600,  standardMax: 1500 },
  facebook:    { min: 100, max: 500,  default: 300,  shortMax: 200,  standardMax: 400  },
  x:           { min: 100, max: 280,  default: 200,  shortMax: 160,  standardMax: 280  },
  newsletter:  { min: 500, max: 3000, default: 1200, shortMax: 800,  standardMax: 1800 },
};

function getLengthZone(n: number, channel: Channel): "short" | "standard" | "long" {
  const cfg = CHANNEL_LENGTH_CONFIG[channel];
  if (n <= cfg.shortMax) return "short";
  if (n <= cfg.standardMax) return "standard";
  return "long";
}

const CHANNELS: { id: Channel; label: string; labelDa: string; icon: React.ElementType }[] = [
  { id: "linkedin", label: "LinkedIn", labelDa: "LinkedIn", icon: Linkedin },
  { id: "facebook", label: "Facebook", labelDa: "Facebook", icon: Facebook },
  { id: "x", label: "X", labelDa: "X", icon: Twitter },
  { id: "newsletter", label: "Newsletter", labelDa: "Nyhedsbrev", icon: Mail },
];

const CHANNEL_OUTPUT_MAP: Record<Channel, { type: ContentOutputType; count: number }[]> = {
  linkedin: [{ type: "linkedin_post" as ContentOutputType, count: 1 }],
  facebook: [{ type: "facebook_post" as ContentOutputType, count: 1 }],
  x: [{ type: "x_post" as ContentOutputType, count: 1 }],
  newsletter: [{ type: "newsletter_post" as ContentOutputType, count: 1 }],
};

interface GeneratorFormProps {
  project: Project;
  onGenerate: (data: {
    inputText: string;
    language: GenerateContentBodyLanguage;
    ctaPreset: GenerateContentBodyCtaPreset | null;
    outputs: ContentOutputRequest[];
    preferredPostType?: string;
    channel?: Channel;
  }) => void;
  isGenerating: boolean;
  demoInputText?: string;
  onAnyChange?: () => void;
  onUpgrade?: () => void;
}

function clampLengthToChannel(length: number | undefined, ch: Channel | undefined): number {
  const cfg = CHANNEL_LENGTH_CONFIG[ch ?? "linkedin"];
  if (length === undefined) return cfg.default;
  return Math.max(cfg.min, Math.min(cfg.max, length));
}

function loadFormState(projectId: number, demoInputText?: string): FormState {
  try {
    const saved = localStorage.getItem(`ce-form-${projectId}`);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<FormState> & { skipDemoFill?: boolean };
      if (parsed.language === "both") parsed.language = "danish";
      parsed.length = clampLengthToChannel(parsed.length, parsed.channel as Channel | undefined);
      const skipDemo = parsed.skipDemoFill === true;
      if (!parsed.inputText && demoInputText && !skipDemo) {
        return { ...DEFAULT_STATE, ...parsed, inputText: demoInputText, inputSource: "demo" };
      }
      // Legacy back-compat: if there's stored inputText with no inputSource
      // tag and it exactly matches a known demo from any locale, mark it as
      // demo so the heal-on-locale-change effect can replace it.
      if (parsed.inputText && parsed.inputSource === undefined && isKnownDemo(parsed.inputText)) {
        parsed.inputSource = "demo";
      }
      return { ...DEFAULT_STATE, ...parsed };
    }
  } catch {}
  return { ...DEFAULT_STATE, inputText: demoInputText ?? "", inputSource: demoInputText ? "demo" : undefined };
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

function getRolePlaceholder(rolePlaceholders: Record<string, string>, fallback: string): string {
  try {
    const proj = localStorage.getItem("ce-user-project") ?? localStorage.getItem("ce-user-role");
    if (proj && rolePlaceholders[proj]) return rolePlaceholders[proj];
  } catch {}
  return fallback;
}

export function GeneratorForm({ project, onGenerate, isGenerating, demoInputText, onAnyChange, onUpgrade }: GeneratorFormProps) {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const { user, generationLimitsEnabled } = useAuth();
  const rawTier = user?.tier ?? "trial";
  const tier = generationLimitsEnabled ? rawTier : (rawTier === "locked" || rawTier === "limited" ? "trial" : rawTier);
  const generationsUsed = user?.generationsUsed ?? 0;
  const trialLeft = generationLimitsEnabled ? Math.max(0, 5 - generationsUsed) : 999;
  const limitedLeft = generationLimitsEnabled ? Math.max(0, 10 - generationsUsed) : 999;

  const [state, setState] = useState<FormState>(() => loadFormState(project.id, demoInputText));
  const { inputText, language, ctaPreset, selectedOutputs, templateId, length, channel } = state;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileDraftRef = useRef<string | null>(null);
  const fileChoiceModeRef = useRef<"original" | "ai">("ai");
  const originalExtractedTextRef = useRef<string | null>(null);
  const [showRefInfo, setShowRefInfo] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState(0);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const { files, isUploading, isRedrafting, upload, redraft, remove } = useProjectFiles(project.id);

  // Activity gauge — compare recent generations to the chosen posting cadence (scoped to active role)
  const { getStoredProject } = useProjectSetup();
  const _roleSlug = getStoredProject() ?? undefined;
  const { data: allGenerations } = useListGenerations(_roleSlug ? { roleSlug: _roleSlug } : undefined);
  const activityGauge = useMemo(() => {
    const cadence = (project.postingCadence ?? "consistent") as "low" | "consistent" | "high";
    const weeklyTarget = cadence === "low" ? 1 : cadence === "high" ? 4 : 2.5;
    const sixWeekTarget = Math.round(weeklyTarget * 6);
    const cutoff = Date.now() - 6 * 7 * 24 * 60 * 60 * 1000;
    const recent = (allGenerations ?? []).filter(
      (g: { projectId: number; createdAt: string }) => g.projectId === project.id && new Date(g.createdAt).getTime() >= cutoff,
    ).length;
    const ratio = sixWeekTarget > 0 ? recent / sixWeekTarget : 0;
    const status: "onTrack" | "slipping" | "offRhythm" | "noData" =
      recent === 0 ? "noData" : ratio >= 0.8 ? "onTrack" : ratio >= 0.5 ? "slipping" : "offRhythm";
    return { status, recent, sixWeekTarget };
  }, [allGenerations, project.id, project.postingCadence]);

  useEffect(() => {
    if (!isGenerating) { setLoadingPhase(0); return; }
    const phases = t.form.generatingPhases;
    const id = setInterval(() => setLoadingPhase((p) => (p + 1) % phases.length), 2200);
    return () => clearInterval(id);
  }, [isGenerating, t.form.generatingPhases]);

  const isDemo = !!demoInputText && inputText.length > 0 && inputText === demoInputText;

  useEffect(() => { setState(loadFormState(project.id, demoInputText)); fileDraftRef.current = null; fileChoiceModeRef.current = "ai"; originalExtractedTextRef.current = null; langCacheRef.current = {}; }, [project.id]);

  const skipDemoOnceRef = useRef(() => {
    try {
      const saved = localStorage.getItem(`ce-form-${project.id}`);
      if (saved) return JSON.parse(saved).skipDemoFill === true;
    } catch {}
    return false;
  });

  useEffect(() => {
    if (skipDemoOnceRef.current()) {
      skipDemoOnceRef.current = () => false;
      return;
    }
    if (!demoInputText) return;
    setState((s) => {
      // Empty: seed with current locale demo.
      if (!s.inputText) return { ...s, inputText: demoInputText, inputSource: "demo" };
      // Already current locale demo — nothing to do.
      if (s.inputText === demoInputText) {
        return s.inputSource === "demo" ? s : { ...s, inputSource: "demo" };
      }
      // Only auto-replace text that we ourselves seeded as a demo. Real
      // user-typed/transcribed input is left untouched. This works in both
      // directions (EN→DA and DA→EN) because we tag the source explicitly.
      if (s.inputSource === "demo") {
        return { ...s, inputText: demoInputText };
      }
      return s;
    });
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

  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [dismissedSuggestion, setDismissedSuggestion] = useState(false);
  const [topicSuggestions, setTopicSuggestions] = useState<Array<{ title: string; description: string }>>([]);
  const [editedTopics, setEditedTopics] = useState<Record<number, { title: string; description: string }>>({});
  const [isSuggestingTopics, setIsSuggestingTopics] = useState(false);
  const [topicError, setTopicError] = useState<string | null>(null);
  const [fileChoiceDialog, setFileChoiceDialog] = useState<{ draftText: string; extractedText: string; truncated: boolean } | null>(null);
  const langCacheRef = useRef<{ danish?: string; english?: string }>({});
  const [langMismatch, setLangMismatch] = useState<{ translatedText: string; detectedLang: string } | null>(null);
  const langCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { open: openFeaturePriority } = useFeaturePriority();

  const postTypeSuggestion = useMemo(() => {
    if (dismissedSuggestion) return null;
    const gens = (allGenerations ?? []) as Generation[];
    return computeSuggestion(gens);
  }, [allGenerations, dismissedSuggestion]);

  const languageRef = useRef(language);
  useEffect(() => { languageRef.current = language; }, [language]);

  useEffect(() => {
    setLangMismatch(null);
    if (langCheckTimerRef.current) clearTimeout(langCheckTimerRef.current);
    if (inputText.trim().length < 3) return;
    langCheckTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: inputText.trim().slice(0, 200), targetLanguage: languageRef.current }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { text: string; translated: boolean };
        const sample = inputText.trim().slice(0, 200);
        if (data.translated && data.text && data.text.trim().toLowerCase() !== sample.toLowerCase()) {
          const detected = languageRef.current === "danish" ? "English" : "dansk";
          setLangMismatch({ translatedText: data.text, detectedLang: detected });
        }
      } catch {}
    }, 1500);
    return () => { if (langCheckTimerRef.current) clearTimeout(langCheckTimerRef.current); };
  }, [inputText, language]);

  const handleSuggestTopics = useCallback(async () => {
    setIsSuggestingTopics(true);
    setTopicError(null);
    try {
      const res = await fetch("/api/content/suggest-topics", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          channel,
          language,
          count: 5,
        }),
      });
      if (!res.ok) throw new Error("Server error");
      const data = await res.json() as { topics: Array<{ title: string; description: string }> };
      setTopicSuggestions(data.topics ?? []);
      setEditedTopics({});
    } catch {
      setTopicError(t.form.suggestTopicsError);
    } finally {
      setIsSuggestingTopics(false);
    }
  }, [project.id, channel, language, t.form.suggestTopicsError]);

  const replaceTranscript = useCallback(async (text: string) => {
    setSpeechError(null);
    langCacheRef.current = {};
    // Always preserve the spoken language verbatim. The langMismatch detector
    // (effect above) will offer an explicit translation banner if the spoken
    // language differs from the chosen content output language.
    setState((s) => {
      // If existing text is just the seeded demo, replace it with the
      // transcript instead of appending — the demo is placeholder content.
      const base = s.inputSource === "demo" ? "" : s.inputText.trim();
      return {
        ...s,
        inputText: base ? base + " " + text : text,
        inputSource: "user",
      };
    });
  }, []);

  const handleSpeechError = useCallback((err: import("@/hooks/use-speech-recognition").SpeechError) => {
    if (err === "permission-denied") setSpeechError(t.form.speechErrorPermission);
    else if (err === "empty-recording") setSpeechError(t.form.speechErrorEmpty);
    else if (err === "transcription-failed") setSpeechError(t.form.speechErrorFailed);
  }, [t.form.speechErrorPermission, t.form.speechErrorEmpty, t.form.speechErrorFailed]);

  const SPOKEN_LANG_STORAGE_KEY = "clarity:spokenLang";
  const readStoredSpokenLang = (): "da-DK" | "en-US" | null => {
    if (typeof window === "undefined") return null;
    try {
      const stored = window.localStorage.getItem(SPOKEN_LANG_STORAGE_KEY);
      if (stored === "da-DK" || stored === "en-US") return stored;
    } catch {
      // ignore (e.g. storage disabled)
    }
    return null;
  };
  const [spokenLang, setSpokenLang] = useState<"da-DK" | "en-US">(
    () => readStoredSpokenLang() ?? (locale === "da" ? "da-DK" : "en-US")
  );
  const [spokenLangOverridden, setSpokenLangOverridden] = useState(
    () => readStoredSpokenLang() !== null
  );
  useEffect(() => {
    if (!spokenLangOverridden) {
      setSpokenLang(locale === "da" ? "da-DK" : "en-US");
    }
  }, [locale, spokenLangOverridden]);
  const chooseSpokenLang = useCallback((lang: "da-DK" | "en-US") => {
    setSpokenLang(lang);
    setSpokenLangOverridden(true);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SPOKEN_LANG_STORAGE_KEY, lang);
      } catch {
        // ignore (e.g. storage disabled / quota)
      }
    }
  }, []);

  const [maxRecordingSeconds, setMaxRecordingSeconds] = useState<number>(300);
  const [recordingLimitLoaded, setRecordingLimitLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/recording-duration", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data) {
          const n = Number(data.maxRecordingDurationSeconds);
          if (Number.isInteger(n) && n > 0) setMaxRecordingSeconds(n);
        }
        setRecordingLimitLoaded(true);
      })
      .catch(() => { if (!cancelled) setRecordingLimitLoaded(true); });
    return () => { cancelled = true; };
  }, []);

  const { isListening, isTranscribing, isSupported: speechSupported, toggle: toggleSpeech, startedAt: recordingStartedAt, audioStream } =
    useSpeechRecognition({
      onTranscript: replaceTranscript,
      onError: handleSpeechError,
      lang: spokenLang,
      maxDurationSeconds: maxRecordingSeconds,
    });

  const [recordingElapsed, setRecordingElapsed] = useState(0);
  useEffect(() => {
    if (!recordingStartedAt) { setRecordingElapsed(0); return; }
    setRecordingElapsed(0);
    const iv = setInterval(() => setRecordingElapsed(Math.floor((Date.now() - recordingStartedAt) / 1000)), 200);
    return () => clearInterval(iv);
  }, [recordingStartedAt]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const recordingRemaining = Math.max(0, maxRecordingSeconds - recordingElapsed);
  const recordingNearLimit = isListening && recordingRemaining <= 30;

  const setInputText = useCallback((text: string) =>
    setState((s) => ({ ...s, inputText: text, inputSource: "user" })), []);

  const setLanguage = useCallback(async (langInput: GenerateContentBodyLanguage) => {
    if (langInput === language) return;
    if (langInput !== "danish" && langInput !== "english") return;
    const lang: "danish" | "english" = langInput;

    const prevLang = language as "danish" | "english";
    if (inputText.trim().length > 0) {
      langCacheRef.current[prevLang] = inputText;
    }

    if (langCacheRef.current[lang]) {
      setState((prev) => ({ ...prev, language: lang, inputText: langCacheRef.current[lang]!, inputSource: "user" }));
      fileDraftRef.current = langCacheRef.current[lang]!;
      onAnyChange?.();
      return;
    }

    if (files.length > 0) {
      const userEdited = fileDraftRef.current !== null && inputText !== fileDraftRef.current;
      if (userEdited && !window.confirm(t.form.redraftOverwriteConfirm)) {
        return;
      }
    }
    setState((prev) => ({ ...prev, language: lang }));
    if (files.length > 0 && fileChoiceModeRef.current === "original" && originalExtractedTextRef.current) {
      const sourceText = originalExtractedTextRef.current;
      const textForTranslation = sourceText.length > 4900 ? sourceText.slice(0, 4900) : sourceText;
      setIsTranslating(true);
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: textForTranslation, targetLanguage: lang }),
        });
        if (!res.ok) throw new Error("Translation failed");
        const data = (await res.json()) as { text: string; translated: boolean };
        const finalText = data.text || sourceText;
        setInputText(finalText);
        fileDraftRef.current = finalText;
        langCacheRef.current[lang] = finalText;
        onAnyChange?.();
      } catch {
        toast({ description: t.form.translationFailed, variant: "destructive" });
      } finally {
        setIsTranslating(false);
      }
    } else if (files.length > 0) {
      const result = await redraft(lang);
      if (result.imageOnly) {
        toast({ description: t.form.redraftImageOnly });
      } else if (result.draftText) {
        setInputText(result.draftText);
        fileDraftRef.current = result.draftText;
        langCacheRef.current[lang] = result.draftText;
        onAnyChange?.();
      }
    } else if (inputText.trim().length > 0) {
      setIsTranslating(true);
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: inputText.trim(), targetLanguage: lang }),
        });
        if (!res.ok) throw new Error("Translation failed");
        const data = (await res.json()) as { text: string; translated: boolean };
        if (data.translated && data.text) {
          setInputText(data.text);
          langCacheRef.current[lang] = data.text;
          onAnyChange?.();
        } else {
          langCacheRef.current[lang] = inputText;
          delete langCacheRef.current[prevLang];
        }
      } catch {
        toast({ description: t.form.translationFailed, variant: "destructive" });
      } finally {
        setIsTranslating(false);
      }
    }
  }, [language, inputText, files.length, redraft, setInputText, onAnyChange, toast, t.form.redraftImageOnly, t.form.redraftOverwriteConfirm, t.form.translationFailed]);

  const setCtaPreset = useCallback((preset: GenerateContentBodyCtaPreset | null) =>
    setState((s) => ({ ...s, ctaPreset: s.ctaPreset === preset ? null : preset })), []);

  const setLength = useCallback((n: number) =>
    setState((s) => ({ ...s, length: n })), []);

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
    const lang: "danish" | "english" = language === "english" ? "english" : "danish";
    const result = await upload(file, lang);
    if (fileInputRef.current) fileInputRef.current.value = "";
    langCacheRef.current = {};
    fileChoiceModeRef.current = "ai";
    originalExtractedTextRef.current = null;
    if (result.draftText && result.extractedText) {
      setFileChoiceDialog({ draftText: result.draftText, extractedText: result.extractedText, truncated: result.truncated });
    } else if (result.draftText) {
      setInputText(result.draftText);
      fileDraftRef.current = result.draftText;
      langCacheRef.current = { [lang]: result.draftText };
      onAnyChange?.();
      if (result.truncated) {
        toast({ description: t.form.fileTruncated });
      }
    }
  };

  const handleFileChoice = async (choice: "original" | "ai") => {
    if (!fileChoiceDialog) return;
    const lang: "danish" | "english" = language === "english" ? "english" : "danish";

    if (choice === "ai") {
      const text = fileChoiceDialog.draftText;
      setInputText(text);
      fileDraftRef.current = text;
      fileChoiceModeRef.current = "ai";
      originalExtractedTextRef.current = null;
      langCacheRef.current = { [lang]: text };
      onAnyChange?.();
      if (fileChoiceDialog.truncated) {
        toast({ description: t.form.fileTruncated });
      }
      setFileChoiceDialog(null);
      return;
    }

    fileChoiceModeRef.current = "original";
    const originalText = fileChoiceDialog.extractedText;
    originalExtractedTextRef.current = originalText;
    const truncated = fileChoiceDialog.truncated;
    setFileChoiceDialog(null);
    const textForTranslation = originalText.length > 4900 ? originalText.slice(0, 4900) : originalText;
    setIsTranslating(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textForTranslation, targetLanguage: lang }),
      });
      if (!res.ok) throw new Error("Translation failed");
      const data = (await res.json()) as { text: string; translated: boolean };
      const finalText = data.text || originalText;
      setInputText(finalText);
      fileDraftRef.current = finalText;
      if (data.translated && finalText !== originalText) {
        const otherLang = lang === "danish" ? "english" : "danish";
        langCacheRef.current = { [lang]: finalText, [otherLang]: originalText };
      } else {
        langCacheRef.current = { [lang]: finalText };
      }
    } catch {
      setInputText(originalText);
      fileDraftRef.current = originalText;
      langCacheRef.current = { [lang]: originalText };
    } finally {
      setIsTranslating(false);
    }
    onAnyChange?.();
    if (truncated) {
      toast({ description: t.form.fileTruncated });
    }
  };

  const handleLangMismatchTranslate = useCallback(async () => {
    if (!langMismatch) return;
    const lang = language as "danish" | "english";
    const otherLang = lang === "danish" ? "english" : "danish";
    const originalText = inputText;
    setLangMismatch(null);
    setIsTranslating(true);
    try {
      const textToTranslate = originalText.length > 4900 ? originalText.slice(0, 4900) : originalText;
      const res = await fetch("/api/translate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToTranslate, targetLanguage: lang }),
      });
      if (!res.ok) throw new Error("Translation failed");
      const data = (await res.json()) as { text: string; translated: boolean };
      if (data.translated && data.text) {
        setInputText(data.text);
        langCacheRef.current = { [lang]: data.text, [otherLang]: originalText };
        onAnyChange?.();
      }
    } catch {
      toast({ description: t.form.translationFailed, variant: "destructive" });
    } finally {
      setIsTranslating(false);
    }
  }, [langMismatch, language, inputText, setInputText, onAnyChange, toast, t.form.translationFailed]);

  const hasText = inputText.trim().length > 10;
  const hasOutputs = Object.keys(selectedOutputs).length > 0;
  const isReady = hasText;
  const totalOutputs = Object.values(selectedOutputs).reduce((a, b) => a + b, 0);

  function sectionFadeClass(): string {
    if (!hasText) return "opacity-40 pointer-events-none select-none transition-all duration-500";
    return "transition-all duration-500";
  }

  const handleSubmit = () => {
    if (!isReady) return;
    const zone = getLengthZone(length, channel);
    const lengthDirective = zone === "short"
      ? `[Preferred length: Short — concise and tight, approximately ${length} characters]\n\n`
      : zone === "long"
      ? `[Preferred length: Long — developed and detailed, approximately ${length} characters]\n\n`
      : `[Preferred length: Standard — balanced, approximately ${length} characters]\n\n`;
    const channelOutputs = CHANNEL_OUTPUT_MAP[channel];
    onGenerate({
      inputText: lengthDirective + inputText,
      language,
      ctaPreset,
      outputs: channelOutputs.map(o => ({ type: o.type, count: o.count })),
      preferredPostType: postTypeSuggestion?.type ?? undefined,
      channel,
    });
  };

  function fileIcon(mime: string) {
    if (mime.startsWith("image/")) return <ImageIcon className="w-3.5 h-3.5" />;
    return <FileText className="w-3.5 h-3.5" />;
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="flex-1 overflow-y-auto">
        {/* Project header — scrolls with content so the editor gets full vertical space */}
        <div className="px-3 sm:px-5 pt-4">
          <div className="rounded-xl border border-border/50 bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex items-start justify-between gap-2 sm:gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm truncate">{project.name}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand/10 text-brand font-semibold uppercase tracking-wide border border-brand/20 shrink-0">
                  {t.form.activeBadge}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 font-medium">{t.form.viewTitle}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 px-2 sm:px-2.5 py-1 rounded-full border border-border/60 bg-muted/40">
              {activityGauge.status !== "noData" && (
                <span
                  className={cn(
                    "w-2 h-2 rounded-full shrink-0",
                    activityGauge.status === "onTrack" && "bg-green-500",
                    activityGauge.status === "slipping" && "bg-amber-400",
                    activityGauge.status === "offRhythm" && "bg-red-500",
                  )}
                />
              )}
              <span className="text-[11px] text-foreground/55 font-medium leading-none">
                {activityGauge.status === "noData"
                  ? t.infoModals.activityLevel.gauge.noData
                  : `${t.infoModals.activityLevel.gauge[activityGauge.status]} · ${activityGauge.recent}/${activityGauge.sixWeekTarget} ${t.infoModals.activityLevel.gauge.suffix}`}
              </span>
              <InfoModal
                title={t.infoModals.activityLevel.title}
                body={t.infoModals.activityLevel.body}
              />
            </div>
          </div>
        </div>

        <div className="px-3 sm:px-5 py-4 space-y-4">

          {/* ── Content language selector ── */}
          <section className="rounded-xl border border-border/50 bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-sm font-semibold text-foreground/90">
                {t.form.steps.language}
              </span>
              <InfoModal title={t.infoModals.fields.sprog.title} body={t.infoModals.fields.sprog.body} />
            </div>
            <p className="text-xs text-muted-foreground mb-2.5 leading-relaxed">
              {t.form.steps.languageHint}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(["danish", "english"] as const).map((lang) => {
                const active = language === lang;
                const label = t.form.steps.languageOptions[lang];
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    disabled={isRedrafting || isTranslating}
                    className={cn(
                      "text-xs px-2.5 py-1 rounded-full border transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed",
                      active
                        ? "bg-brand text-brand-foreground border-brand"
                        : "bg-background border-border/60 text-foreground/60 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Channel selector ── */}
          <section className="rounded-xl border border-border/50 bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-sm font-semibold text-foreground/90">
                {locale === "da" ? "KANAL" : "CHANNEL"}
              </span>
              <InfoModal title={t.infoModals.fields.kanal.title} body={t.infoModals.fields.kanal.body} />
            </div>
            <p className="text-xs text-muted-foreground mb-2.5 leading-relaxed">
              {locale === "da" ? "Vælg den kanal, dit indhold skal bruges på." : "Choose the channel your content will be published on."}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CHANNELS.map((ch) => {
                const active = channel === ch.id;
                const Icon = ch.icon;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setState(prev => ({ ...prev, channel: ch.id, length: CHANNEL_LENGTH_CONFIG[ch.id].default }));
                      if (onAnyChange) onAnyChange();
                    }}
                    disabled={isGenerating}
                    className={cn(
                      "flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed",
                      active
                        ? "bg-brand text-brand-foreground border-brand"
                        : "bg-background border-border/60 text-foreground/60 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                    )}
                  >
                    <Icon className="w-3 h-3" />
                    {locale === "da" ? ch.labelDa : ch.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Har du noget, vi kan tage udgangspunkt i? ── */}
          <section className="rounded-xl border border-border/50 bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm font-semibold text-foreground/90">
                {t.form.steps.referenceFiles}
              </span>
              <InfoModal title={t.infoModals.fields.kildemateriale.title} body={t.infoModals.fields.kildemateriale.body} />
              <span className="text-xs text-muted-foreground font-normal">
                · {t.form.steps.closingStyleBadge}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
              {t.form.steps.referenceFilesHelper}
            </p>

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
                      onClick={() => { remove(file.id); fileDraftRef.current = null; fileChoiceModeRef.current = "ai"; originalExtractedTextRef.current = null; }}
                      className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors shrink-0 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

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
              className="flex items-center gap-2 px-4 py-3 border-2 border-dashed border-brand/40 rounded-2xl text-sm text-brand/70 font-medium hover:border-brand hover:text-brand hover:bg-brand/5 transition-all duration-150 w-full justify-center disabled:opacity-50"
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

          {/* ── Din tekst / idé ── */}
          <section className="rounded-xl border border-border/50 bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
                {t.form.steps.sourceText}
              </span>
              {isDemo && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-highlight bg-highlight/10 border border-highlight/20 rounded-full px-2.5 py-0.5">
                  {t.form.demoLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
              {t.form.sourceTextHelper}
            </p>

            {/* Voice button — prominent mic button above textarea */}
            {speechSupported && (
              <div className="mb-3">
                <button
                  type="button"
                  onClick={() => { setSpeechError(null); toggleSpeech(); }}
                  disabled={isTranscribing || isTranslating || (!isListening && !recordingLimitLoaded)}
                  className={cn(
                    "group flex items-center justify-center gap-2.5 w-full px-5 py-3.5 rounded-2xl text-sm font-semibold border-2 transition-all duration-200 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed",
                    isListening
                      ? "bg-red-600 text-white border-red-600 shadow-red-600/25 shadow-md"
                      : (isTranscribing || isTranslating)
                      ? "bg-brand/10 text-brand border-brand/40"
                      : "bg-card text-foreground/70 border-border/70 hover:border-brand hover:text-brand hover:bg-brand/[0.04] hover:shadow-brand/10 hover:shadow-md"
                  )}
                >
                  {isListening ? (
                    <>
                      <span className={cn("w-4 h-4 rounded-sm bg-white shrink-0", recordingNearLimit && "animate-pulse")} />
                      <span>{t.form.stopRecording}</span>
                      <span className={cn(
                        "text-xs font-normal tabular-nums",
                        recordingNearLimit ? "opacity-100 font-semibold" : "opacity-90",
                      )}>
                        {formatTime(recordingRemaining)} / {formatTime(maxRecordingSeconds)}
                      </span>
                    </>
                  ) : (isTranscribing || isTranslating) ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      <span>{isTranslating ? t.form.translating : t.form.transcribing}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-5 h-5 group-hover:scale-110 transition-transform" />
                      <span>{t.form.recordVoice}</span>
                    </>
                  )}
                </button>
                {/* Live audio waveform — visual confirmation that mic is capturing */}
                {isListening && audioStream && (
                  <div className="mt-2 px-2 py-1.5 rounded-lg bg-red-50 border border-red-100">
                    <AudioWaveform stream={audioStream} />
                  </div>
                )}
                {/* Spoken language selector */}
                {!isListening && !isTranscribing && !isTranslating && (
                  <>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-xs text-muted-foreground">{t.form.speakingIn}:</span>
                      {(["da-DK", "en-US"] as const).map((lang) => {
                        const label = lang === "da-DK" ? "Dansk" : "English";
                        const active = spokenLang === lang;
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => chooseSpokenLang(lang)}
                            disabled={isListening}
                            className={cn(
                              "text-xs px-2.5 py-1 rounded-full border transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed",
                              active
                                ? "bg-brand text-brand-foreground border-brand"
                                : "bg-background border-border/60 text-foreground/60 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                            )}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    {((spokenLang === "da-DK" && language === "english") ||
                      (spokenLang === "en-US" && language === "danish")) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {(t.form.willBeTranslatedTo as string).replace(
                          "{target}",
                          language === "danish" ? t.home.languageDanish : t.home.languageEnglish
                        )}
                      </p>
                    )}
                  </>
                )}
                {speechError && (
                  <p className="mt-1.5 text-xs text-destructive flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {speechError}
                  </p>
                )}
              </div>
            )}

            {/* Topic suggestion button + results */}
            <div className="mb-3">
              <button
                type="button"
                onClick={handleSuggestTopics}
                disabled={isSuggestingTopics || isGenerating}
                className={cn(
                  "group flex items-center justify-center gap-2.5 w-full px-5 py-3.5 rounded-2xl text-sm font-semibold border-2 transition-all duration-200 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed",
                  isSuggestingTopics
                    ? "bg-brand/10 text-brand border-brand/40"
                    : topicSuggestions.length > 0
                    ? "bg-card text-foreground/70 border-border/70 hover:border-brand hover:text-brand hover:bg-brand/[0.04] hover:shadow-brand/10 hover:shadow-md"
                    : "bg-card text-foreground/70 border-border/70 hover:border-brand hover:text-brand hover:bg-brand/[0.04] hover:shadow-brand/10 hover:shadow-md"
                )}
              >
                {isSuggestingTopics ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>{t.form.suggestingTopics}</span>
                  </>
                ) : (
                  <>
                    <Lightbulb className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    <span>{topicSuggestions.length > 0 ? t.form.suggestMore : t.form.suggestTopics}</span>
                  </>
                )}
              </button>
              {topicError && (
                <p className="mt-1.5 text-xs text-destructive flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {topicError}
                </p>
              )}
            </div>

            <AnimatePresence>
              {topicSuggestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mb-3 overflow-hidden"
                >
                  <div className="flex flex-col gap-2">
                    {topicSuggestions.map((topic, idx) => {
                      const edited = editedTopics[idx];
                      const currentTitle = edited?.title ?? topic.title;
                      const currentDesc = edited?.description ?? topic.description;
                      return (
                        <div
                          key={idx}
                          className="group/topic flex flex-col text-left px-4 py-3.5 rounded-xl border border-border/50 bg-card hover:border-brand/30 transition-all duration-150"
                        >
                          <div className="flex items-start gap-3">
                            <span className="text-brand/50 text-xs font-bold mt-2 shrink-0 w-5 text-center">
                              {idx + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={currentTitle}
                                onChange={(e) => setEditedTopics(prev => ({
                                  ...prev,
                                  [idx]: { title: e.target.value, description: currentDesc }
                                }))}
                                className="w-full text-sm font-semibold text-foreground/85 bg-transparent border-0 border-b border-transparent hover:border-border/50 focus:border-brand/40 focus:outline-none py-0.5 transition-colors placeholder:text-muted-foreground/40"
                              />
                              <textarea
                                value={currentDesc}
                                onChange={(e) => setEditedTopics(prev => ({
                                  ...prev,
                                  [idx]: { title: currentTitle, description: e.target.value }
                                }))}
                                rows={3}
                                className="w-full text-[12.5px] text-muted-foreground/75 bg-transparent border-0 border-b border-transparent hover:border-border/50 focus:border-brand/40 focus:outline-none mt-1.5 leading-relaxed resize-none transition-colors placeholder:text-muted-foreground/40"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end mt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setInputText(currentTitle + "\n\n" + currentDesc);
                                setTopicSuggestions([]);
                                setEditedTopics({});
                                langCacheRef.current = {};
                                onAnyChange?.();
                              }}
                              className="text-xs font-semibold text-brand/70 hover:text-brand bg-brand/[0.06] hover:bg-brand/[0.12] px-3 py-1.5 rounded-lg transition-colors"
                            >
                              {t.form.useThisTopic} →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Post type suggestion hint */}
            {postTypeSuggestion && (() => {
              const suggI18n = (t.history as Record<string, unknown>).suggestion as Record<string, unknown>;
              const reasons = suggI18n.reasons as Record<string, string>;
              const SUGGESTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
                Personal: User, "Professional insight": Briefcase, Sales: Tag, Case: FileText,
                Opinion: MessageSquare, "Behind the scenes": Camera, Educational: GraduationCap, "Offer / campaign": Tag,
              };
              const Icon = SUGGESTION_ICONS[postTypeSuggestion.type] ?? Lightbulb;
              const labels = t.history.postTypeLabels as Record<string, string>;
              const label = labels[postTypeSuggestion.type] ?? postTypeSuggestion.type;
              const reason = reasons[postTypeSuggestion.reason] ?? "";
              return (
                <div className="flex items-center gap-2 px-3.5 py-2.5 bg-brand/5 border border-brand/15 rounded-xl text-[11.5px]">
                  <Lightbulb className="w-3.5 h-3.5 text-brand/60 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-muted-foreground/70">{String(suggI18n.prefix)}: </span>
                    <span className="font-semibold text-foreground/80 inline-flex items-center gap-1">
                      <Icon className="w-3 h-3" />
                      {label}
                    </span>
                    {reason && <span className="text-muted-foreground/55"> · {reason}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissedSuggestion(true)}
                    className="text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors text-[10px] shrink-0"
                    title={String(suggI18n.dismiss)}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })()}

            <div className="relative">
              <Textarea
                placeholder={getRolePlaceholder(t.form.rolePlaceholders as Record<string, string>, t.form.steps.sourceTextPlaceholder)}
                className={cn(
                  "min-h-[240px] text-sm leading-relaxed p-4 bg-card border-border/60 focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:border-brand/60 rounded-2xl resize-y shadow-sm transition-shadow duration-200 placeholder:text-muted-foreground/40",
                  isRedrafting && "opacity-40 pointer-events-none"
                )}
                value={inputText}
                onChange={(e) => { setState((s) => ({ ...s, inputText: e.target.value, inputSource: "user" })); langCacheRef.current = {}; onAnyChange?.(); }}
              />
              {isRedrafting && (
                <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-card/60 backdrop-blur-[2px]">
                  <div className="flex items-center gap-2 text-sm text-brand font-medium">
                    <Upload className="w-4 h-4 animate-bounce" />
                    {t.form.redrafting}
                  </div>
                </div>
              )}
              <AnimatePresence>
                {langMismatch && !isTranslating && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.2 }}
                    className="absolute bottom-2 left-2 right-2 z-10"
                  >
                    <div className="flex items-center gap-2 px-3 py-2 bg-amber-50/95 dark:bg-amber-950/90 border border-amber-200/60 dark:border-amber-800/40 rounded-xl text-[12px] shadow-sm backdrop-blur-sm">
                      <Languages className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="flex-1 text-amber-800 dark:text-amber-300">
                        {(t.form.langMismatchPrompt as string).replace("{detected}", langMismatch.detectedLang)}
                      </span>
                      <button
                        type="button"
                        onClick={handleLangMismatchTranslate}
                        className="text-[11px] font-semibold text-brand hover:text-brand/80 transition-colors whitespace-nowrap"
                      >
                        {(t.form.langMismatchTranslate as string).replace("{target}", language === "danish" ? t.home.languageDanish : t.home.languageEnglish)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLangMismatch(null)}
                        className="text-amber-400 hover:text-amber-600 dark:text-amber-600 dark:hover:text-amber-400 transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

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

          {/* ── Hvad er dit mål / Stil / Undgå ── */}
          <section className={cn("rounded-xl border border-border/50 bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]", sectionFadeClass())}>
            <BrainpoolingPanel
              projectId={project.id}
              hideTemplates
            />
            <p className="text-[11px] text-muted-foreground/60 mt-4 italic">
              {t.form.brandProfileHint}
            </p>
          </section>


          {/* ── Længde ── */}
          <section className={cn("rounded-xl border border-border/50 bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]", sectionFadeClass())}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm font-semibold text-foreground/80 uppercase tracking-widest">
                {t.form.lengthLabel}
              </span>
              <InfoModal title={t.infoModals.fields.laengde.title} body={t.infoModals.fields.laengde.body} />
            </div>
            {(() => {
              const cfg = CHANNEL_LENGTH_CONFIG[channel];
              const pct = (length - cfg.min) / (cfg.max - cfg.min);
              const zone = getLengthZone(length, channel);
              const fillPct = Math.max(0, Math.min(100, pct * 100));
              return (
                <div className="mx-auto max-w-[560px]">
                  {/* Character count — centered, prominent */}
                  <div className="text-center mb-4 select-none">
                    <span className="text-2xl font-bold text-foreground tabular-nums">
                      {t.form.lengthChars.split("{n}")[0].trim()} {length.toLocaleString()}
                    </span>
                    <span className="ml-1.5 text-sm text-muted-foreground font-medium">
                      {t.form.lengthChars.split("{n}")[1]?.trim()}
                    </span>
                  </div>

                  {/* Track + thumb */}
                  <div className="relative flex items-center" style={{ height: "28px" }}>
                    {/* Background track */}
                    <div className="absolute inset-y-0 my-auto h-[5px] w-full rounded-full bg-border/50" />
                    {/* Filled portion */}
                    <div
                      className="absolute inset-y-0 my-auto h-[5px] rounded-full bg-brand/40 transition-none"
                      style={{ width: `${fillPct}%` }}
                    />
                    {/* Range input */}
                    <input
                      type="range"
                      min={cfg.min}
                      max={cfg.max}
                      step={channel === "x" ? 10 : 25}
                      value={length}
                      onChange={(e) => setLength(Number(e.target.value))}
                      className="absolute inset-0 w-full h-full appearance-none cursor-pointer bg-transparent outline-none
                        [&::-webkit-slider-runnable-track]:appearance-none [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-runnable-track]:h-[5px]
                        [&::-moz-range-track]:bg-transparent [&::-moz-range-track]:h-[5px] [&::-moz-range-track]:border-0
                        [&::-moz-range-progress]:bg-transparent
                        [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-brand [&::-webkit-slider-thumb]:border-[2.5px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(0,0,0,0.18)] [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:active:cursor-grabbing
                        [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-brand [&::-moz-range-thumb]:border-[2.5px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:shadow-[0_2px_8px_rgba(0,0,0,0.18)] [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:appearance-none"
                    />
                  </div>

                  {/* Zone labels */}
                  <div className="flex justify-between mt-3 select-none">
                    <span className={cn(
                      "text-xs font-semibold transition-colors duration-150",
                      zone === "short" ? "text-brand" : "text-muted-foreground/35"
                    )}>
                      {t.form.lengthZoneShort}
                    </span>
                    <span className={cn(
                      "text-xs font-semibold transition-colors duration-150",
                      zone === "standard" ? "text-brand" : "text-muted-foreground/35"
                    )}>
                      {t.form.lengthZoneStandard}
                    </span>
                    {channel !== "x" && (
                      <span className={cn(
                        "text-xs font-semibold transition-colors duration-150",
                        zone === "long" ? "text-brand" : "text-muted-foreground/35"
                      )}>
                        {t.form.lengthZoneLong}
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}
          </section>

        </div>
      </div>

      {/* Trial status banner (limited mode) */}
      {tier === "limited" && (
        <div className="border-t border-upgrade-border bg-upgrade-muted/60 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 sm:gap-4 shrink-0">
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
            onClick={() => onUpgrade?.()}
            className="text-xs font-semibold text-upgrade hover:text-upgrade/80 flex items-center gap-1 shrink-0 transition-colors"
          >
            {t.sidebar.upgrade} <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Sticky generate bar */}
      {tier === "locked" ? (
        <div className="border-t border-upgrade-border/50 bg-upgrade-muted/40 backdrop-blur-md px-4 sm:px-6 py-4 sm:py-5 shrink-0">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="w-10 h-10 rounded-xl bg-upgrade-muted border border-upgrade-border flex items-center justify-center shrink-0">
              <Lock className="w-[18px] h-[18px] text-upgrade" />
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
              onClick={() => onUpgrade?.()}
            >
              {t.sidebar.upgrade} <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="border-t border-border/40 bg-card/98 backdrop-blur-md shrink-0 shadow-[0_-4px_16px_rgba(0,0,0,0.05)]">
          <div className="px-4 pt-4 pb-4 space-y-3">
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
            <div className="flex items-center gap-2 shrink-0">
              {isReady && !isGenerating && (
                <MarketContextActiveBadge marketsRaw={project?.markets} />
              )}
              {isReady && !isGenerating && (
                <span className="text-[11px] text-muted-foreground/50 flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  {t.form.ctaSpeedSignal}
                </span>
              )}
            </div>
          </div>
          </div>
        </div>
      )}
      <Dialog open={!!fileChoiceDialog} onOpenChange={(open) => { if (!open) setFileChoiceDialog(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t.form.fileChoiceTitle}</DialogTitle>
            <DialogDescription className="sr-only">{t.form.fileChoiceTitle}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 mt-2">
            <button
              type="button"
              onClick={() => handleFileChoice("original")}
              className="flex items-start gap-3 p-4 rounded-xl border border-border/60 bg-card hover:border-brand/40 hover:bg-brand/[0.03] transition-all text-left group"
            >
              <FileType className="w-5 h-5 text-muted-foreground group-hover:text-brand mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-foreground">{t.form.fileChoiceOriginal}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{t.form.fileChoiceOriginalDesc}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleFileChoice("ai")}
              className="flex items-start gap-3 p-4 rounded-xl border border-brand/30 bg-brand/[0.04] hover:bg-brand/[0.08] transition-all text-left group"
            >
              <Wand2 className="w-5 h-5 text-brand mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-foreground">{t.form.fileChoiceAI}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{t.form.fileChoiceAIDesc}</p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
