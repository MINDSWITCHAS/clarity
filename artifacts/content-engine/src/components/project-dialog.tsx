import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Project, useListProjects, useUpdateProject, type CreateProjectBody } from "@workspace/api-client-react";
import { useProjectMutations } from "@/hooks/use-project-mutations";
import { useAutosave } from "@/hooks/use-autosave";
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
import { useFeaturePriority } from "@/components/feature-priority-modal";
import {
  Brain,
  Upload,
  Linkedin,
  Pencil,
  Info,
  Loader2,
  CheckCircle2,
  Check,
  AlertCircle,
  X,
  Plus,
  FileText,
  Globe,
  Link2,
  Users,
  ImageIcon,
  Sparkles,
  Mic,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
type ToneOverrideMarket = { summary?: string; avoid?: string[]; prefer?: string[] };
type ToneOverride = { danish?: ToneOverrideMarket; international?: ToneOverrideMarket };
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { InfoModal } from "./info-modal";
import { AutosaveBadge } from "./autosave-badge";
import { MarketContextCompact } from "./market-context-hero";
import { MarketContextEditor } from "./market-context-editor";
import { DANISH_CALENDAR, INTERNATIONAL_CALENDAR } from "@workspace/market-intelligence";

const MARKET_OPTIONS = ["dansk", "international"] as const;
type MarketOption = typeof MARKET_OPTIONS[number];

const CADENCE_OPTIONS = ["low", "consistent", "high"] as const;
type CadenceOption = typeof CADENCE_OPTIONS[number];

function makeProjectSchema(v: { nameRequired: string; purposeRequired: string; toneRequired: string; audienceRequired: string }) {
  return z.object({
    name: z.string().min(1, v.nameRequired),
    purpose: z.string().min(1, v.purposeRequired),
    toneOfVoice: z.string().min(1, v.toneRequired),
    audience: z.string().min(1, v.audienceRequired),
    brandGuidelines: z.string().optional().default(""),
    ctaStyle: z.string().optional().default(""),
    markets: z.string().default("dansk"),
    postingCadence: z.string().default("consistent"),
    manualContext: z.string().optional().default(""),
  });
}

// Lenient schema for autosave — saves partial data without blocking on empty required fields
const autosaveSchema = z.object({
  name: z.string().default(""),
  purpose: z.string().default(""),
  toneOfVoice: z.string().default(""),
  audience: z.string().default(""),
  brandGuidelines: z.string().optional().default(""),
  ctaStyle: z.string().optional().default(""),
  markets: z.string().optional().default("dansk"),
  postingCadence: z.string().optional().default("consistent"),
  manualContext: z.string().optional().default(""),
});

type ProjectFormValues = z.infer<ReturnType<typeof makeProjectSchema>>;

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

type GenMode = "manual" | "cv" | "linkedin" | "industry";
type GenStatus = "idle" | "loading" | "success" | "error";

type AiFieldKey = "purpose" | "toneOfVoice" | "audience" | "brandGuidelines" | "ctaStyle" | "postingCadence";

type WizardStep = "describe" | "review" | "form";

type CalendarRelevanceMap = Record<string, "relevant" | "not_relevant" | "neutral">;

interface ProjectSuggestion {
  inferredIndustry: string;
  inferredSubIndustry?: string;
  audience: string[];
  businessModel: "b2b" | "b2c" | "mixed";
  geography: "local-da" | "danish" | "international" | "mixed";
  recommendedMarket: "danish" | "international";
  recommendedContentLanguage: "danish" | "english";
  toneSummary: string;
  preferWords: string[];
  avoidWords: string[];
  calendarRelevance: CalendarRelevanceMap;
  customEventSuggestions: { name: string; note?: string; cadence?: string }[];
  seasonalNote?: string;
  postingCadence: "low" | "consistent" | "high";
  contentAngles: string[];
  confidence: number;
  explanation: string;
  purpose: string;
  toneOfVoice: string;
  brandGuidelines: string;
  ctaStyle: string;
}

function InfoPopover({ content }: { content: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-muted text-muted-foreground hover:bg-muted/80 transition-colors shrink-0"
          aria-label="Info"
        >
          <Info className="w-2.5 h-2.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        className="max-w-[calc(100vw-2rem)] w-72 text-xs leading-relaxed text-muted-foreground p-3"
      >
        {content}
      </PopoverContent>
    </Popover>
  );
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
  const { t, locale } = useI18n();
  const { open: openFeaturePriority } = useFeaturePriority();
  const pd = t.projectDialog;
  const big = t.brandIdentityGen;
  const projectSchema = useMemo(() => makeProjectSchema(pd.validation), [pd.validation]);

  const silentUpdateMutation = useUpdateProject();
  const silentUpdateRef = useRef(silentUpdateMutation.mutateAsync);
  useEffect(() => { silentUpdateRef.current = silentUpdateMutation.mutateAsync; });

  const autosave = useAutosave<ProjectFormValues>(
    async (values) => {
      if (project?.id) {
        await silentUpdateRef.current({ id: project.id, data: values });
      }
    },
    1000,
  );

  // Capture initialValues at the moment the dialog opens — prevents re-runs when parent
  // re-renders with a new object reference (e.g. after cache invalidation from autosave).
  const capturedInitialValuesRef = useRef<typeof initialValues>(null);

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: "",
      purpose: "",
      toneOfVoice: "",
      audience: "",
      brandGuidelines: "",
      ctaStyle: "",
      markets: "dansk",
      postingCadence: "consistent",
      manualContext: "",
    },
  });

  // Brand identity generation state
  const [genMode, setGenMode] = useState<GenMode>("manual");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [persistedCvFilename, setPersistedCvFilename] = useState<string | null>(null);
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [industry, setIndustry] = useState("");
  const [industrySuggestionsOpen, setIndustrySuggestionsOpen] = useState(false);
  const [industryActiveIndex, setIndustryActiveIndex] = useState(-1);
  const [aiFilledFields, setAiFilledFields] = useState<Set<AiFieldKey>>(new Set());
  const [calendarRelevance, setCalendarRelevance] = useState<Record<string, "relevant" | "not_relevant" | "neutral"> | null>(null);
  const [keptEventIds, setKeptEventIds] = useState<Set<string>>(new Set());
  const [genStatus, setGenStatus] = useState<GenStatus>("idle");
  const [genError, setGenError] = useState<string | null>(null);
  const [wasGenerated, setWasGenerated] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Brand guide upload state
  const [brandGuideUploading, setBrandGuideUploading] = useState(false);
  const brandGuideInputRef = useRef<HTMLInputElement>(null);

  const handleBrandGuideUpload = useCallback(async (file: File) => {
    const toasts = t.sidebar.roleToasts;
    const allowedTypes = ["application/pdf", "text/plain"];
    if (!allowedTypes.includes(file.type)) {
      toast({ title: toasts.brandGuideUnsupportedType, variant: "destructive" });
      if (brandGuideInputRef.current) brandGuideInputRef.current.value = "";
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast({ title: toasts.brandGuideFileTooLarge, variant: "destructive" });
      if (brandGuideInputRef.current) brandGuideInputRef.current.value = "";
      return;
    }
    setBrandGuideUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const base = import.meta.env.BASE_URL ?? "/";
      const res = await fetch(`${base}api/extract-text`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({})) as { error?: string };
        const errorMap: Record<string, string> = {
          UNSUPPORTED_FILE_TYPE: toasts.brandGuideUnsupportedType,
          EMPTY_FILE: toasts.brandGuideEmptyFile,
          EXTRACT_FAILED: toasts.brandGuideUploadFailed,
        };
        toast({ title: errorMap[errData.error ?? ""] ?? toasts.brandGuideUploadFailed, variant: "destructive" });
        return;
      }
      const data = await res.json() as { text: string; warning?: string };
      if (data.warning === "EMPTY_CONTENT" || !data.text) {
        toast({ title: toasts.brandGuideEmptyFile, variant: "destructive" });
        return;
      }
      form.setValue("brandGuidelines", data.text, { shouldDirty: true });
      toast({ title: toasts.brandGuideUploadSuccess });
    } catch {
      toast({ title: toasts.brandGuideUploadFailed, variant: "destructive" });
    } finally {
      setBrandGuideUploading(false);
      if (brandGuideInputRef.current) brandGuideInputRef.current.value = "";
    }
  }, [form, toast, t]);

  // Market selection state — single choice: "dansk" or "international"
  const [selectedMarket, setSelectedMarket] = useState<MarketOption>("dansk");

  const selectMarket = useCallback((market: MarketOption) => {
    setSelectedMarket(market);
    form.setValue("markets", market, { shouldDirty: true });
  }, [form]);

  // Cadence state — single choice: "low" | "consistent" | "high"
  const [selectedCadence, setSelectedCadence] = useState<CadenceOption>("consistent");

  const selectCadence = useCallback((cadence: CadenceOption) => {
    setSelectedCadence(cadence);
    form.setValue("postingCadence", cadence, { shouldDirty: true });
  }, [form]);

  // Audience chip state
  const [audienceSelectedChips, setAudienceSelectedChips] = useState<string[]>([]);
  const [audienceCustomChips, setAudienceCustomChips] = useState<string[]>([]);
  const [audienceAddInput, setAudienceAddInput] = useState("");
  const [showAudienceInput, setShowAudienceInput] = useState(false);
  const audienceInputRef = useRef<HTMLInputElement>(null);

  // Source material (UI only — not yet saved to DB)
  const [sourceWebsite, setSourceWebsite] = useState("");
  const [sourceLinkedin, setSourceLinkedin] = useState("");
  const [sourceExtra, setSourceExtra] = useState("");

  // Competitors (UI only)
  const [competitors, setCompetitors] = useState(["", ""]);

  // Inspiration (UI only)
  const [inspirations, setInspirations] = useState(["", ""]);

  // ── AI-guided wizard state ──
  const [wizardStep, setWizardStep] = useState<WizardStep>("form");
  const [wizardDescription, setWizardDescription] = useState("");
  const [suggestStatus, setSuggestStatus] = useState<GenStatus>("idle");
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<ProjectSuggestion | null>(null);
  const [reviewToneSummary, setReviewToneSummary] = useState("");
  const [reviewPreferWords, setReviewPreferWords] = useState<string[]>([]);
  const [reviewAvoidWords, setReviewAvoidWords] = useState<string[]>([]);
  const [preferAddInput, setPreferAddInput] = useState("");
  const [avoidAddInput, setAvoidAddInput] = useState("");
  const [reviewIndustry, setReviewIndustry] = useState("");
  const [reviewSubIndustry, setReviewSubIndustry] = useState("");
  const [sourceExpanded, setSourceExpanded] = useState(false);
  const aiSetup = (pd as typeof pd & { aiSetup: Record<string, string> }).aiSetup;

  // Voice input for the wizard description (reuses existing transcribe pipeline)
  const wizardSpokenLang = locale === "da" ? "da-DK" : "en-US";
  const handleVoiceTranscript = useCallback((text: string) => {
    setWizardDescription((prev) => {
      const t = text.trim();
      if (!t) return prev;
      return prev.trim() ? `${prev.trim()} ${t}` : t;
    });
    if (suggestStatus === "error") {
      setSuggestStatus("idle");
      setSuggestError(null);
    }
  }, [suggestStatus]);
  const handleVoiceError = useCallback((err: "permission-denied" | "not-supported" | "empty-recording" | "transcription-failed" | null) => {
    if (!err) return;
    if (err === "permission-denied") setSuggestError(aiSetup.voiceErrorPermission);
    else if (err === "empty-recording") setSuggestError(aiSetup.voiceErrorEmpty);
    else setSuggestError(aiSetup.voiceErrorGeneric);
    setSuggestStatus("error");
  }, [aiSetup]);
  const {
    isListening: voiceListening,
    isTranscribing: voiceTranscribing,
    isSupported: voiceSupported,
    toggle: toggleVoice,
  } = useSpeechRecognition({
    onTranscript: handleVoiceTranscript,
    onError: handleVoiceError,
    lang: wizardSpokenLang,
    maxDurationSeconds: 120,
  });

  const buildAudienceValue = useCallback((selected: string[], custom: string[]) => {
    // Merge selected + custom, de-duplicate, drop any invalid chips
    const combined = [...selected, ...custom].filter((c, i, arr) => arr.indexOf(c) === i);
    return combined.join(", ");
  }, []);

  // Only allow chips that are short labels (max 30 chars, max 4 words)
  const isValidAudienceChip = (chip: string) =>
    chip.length > 0 && chip.length <= 30 && chip.trim().split(/\s+/).length <= 4;

  const toggleAudienceChip = useCallback((chip: string) => {
    setAudienceSelectedChips((prev) => {
      const next = prev.includes(chip) ? prev.filter(c => c !== chip) : [...prev, chip];
      form.setValue("audience", buildAudienceValue(next, audienceCustomChips), { shouldDirty: true, shouldValidate: true });
      return next;
    });
  }, [form, buildAudienceValue, audienceCustomChips]);

  const addAudienceCustomChip = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setAudienceCustomChips((prev) => {
      const next = [...prev, trimmed];
      form.setValue("audience", buildAudienceValue(audienceSelectedChips, next), { shouldDirty: true, shouldValidate: true });
      return next;
    });
    setAudienceAddInput("");
    setShowAudienceInput(false);
  }, [form, buildAudienceValue, audienceSelectedChips]);

  const removeAudienceCustomChip = useCallback((chip: string) => {
    setAudienceCustomChips((prev) => {
      const next = prev.filter(c => c !== chip);
      form.setValue("audience", buildAudienceValue(audienceSelectedChips, next), { shouldDirty: true, shouldValidate: true });
      return next;
    });
  }, [form, buildAudienceValue, audienceSelectedChips]);

  useEffect(() => {
    if (open) {
      // Snapshot initialValues once on open — don't let parent re-renders with new
      // object references re-trigger this effect and reset the autosave status.
      capturedInitialValuesRef.current = initialValues;
      const iv = capturedInitialValuesRef.current;
      const existingAudience = project?.audience ?? iv?.audience ?? "";
      const existingMarkets = project?.markets ?? "dansk";
      // Single select: take the first valid market value (handles legacy comma-separated data)
      const firstMarket = existingMarkets
        .split(",")
        .map((m) => m.trim())
        .find((m): m is MarketOption => MARKET_OPTIONS.includes(m as MarketOption));
      const resolvedMarket = firstMarket ?? "dansk";
      setSelectedMarket(resolvedMarket);

      const existingCadence = (project?.postingCadence ?? "consistent") as CadenceOption;
      const resolvedCadence = CADENCE_OPTIONS.includes(existingCadence) ? existingCadence : "consistent";
      setSelectedCadence(resolvedCadence);

      form.reset(
        project
          ? {
              name: project.name,
              purpose: project.purpose,
              toneOfVoice: project.toneOfVoice,
              audience: project.audience,
              brandGuidelines: project.brandGuidelines,
              ctaStyle: project.ctaStyle,
              markets: resolvedMarket,
              postingCadence: resolvedCadence,
              manualContext: project.manualContext ?? "",
            }
          : {
              name: "",
              purpose: iv?.purpose ?? "",
              toneOfVoice: iv?.toneOfVoice ?? "",
              audience: existingAudience,
              brandGuidelines: iv?.brandGuidelines ?? "",
              ctaStyle: iv?.ctaStyle ?? "",
              markets: "dansk",
              postingCadence: "consistent",
              manualContext: "",
            }
      );
      // Reset audience chip state — parse existing audience into predefined chips + custom chips
      {
        const pdExt = pd as typeof pd & { audienceChips: readonly string[] };
        const predefined = pdExt.audienceChips as readonly string[];
        const parts = existingAudience.split(",").map((s: string) => s.trim()).filter(isValidAudienceChip);
        const preSelected = parts.filter((p: string) => predefined.includes(p));
        const custom = parts.filter((p: string) => !predefined.includes(p));
        // De-duplicate custom chips
        const uniqueCustom = [...new Set(custom)];
        setAudienceSelectedChips(preSelected);
        setAudienceCustomChips(uniqueCustom);
        setAudienceAddInput("");
        setShowAudienceInput(false);
      }
      // Restore persisted brand source mode / URL, or default to manual
      const savedMode = (project?.brandSourceMode as GenMode) || "manual";
      setGenMode(savedMode);
      setCvFile(null);
      setPersistedCvFilename(project?.brandSourceCvFilename ?? null);
      setLinkedinUrl(project?.brandSourceLinkedinUrl ?? "");
      setIndustry(project?.industry ?? "");
      setAiFilledFields(new Set());
      setCalendarRelevance(null);
      setKeptEventIds(new Set());
      setGenStatus("idle");
      setGenError(null);
      setWasGenerated(false);
      // Load / reset source material fields — persist what was saved on the project
      setSourceWebsite(project?.sourceWebsite ?? "");
      setSourceLinkedin(project?.sourceLinkedin ?? "");
      setSourceExtra(project?.sourceExtra ?? "");
      setCompetitors([project?.competitor1 ?? "", project?.competitor2 ?? ""]);
      setInspirations([project?.inspiration1 ?? "", project?.inspiration2 ?? ""]);
      // Show "Gemt" immediately when opening an existing role
      if (project) autosave.markSaved();
      else autosave.reset();

      // Wizard: only show for new projects. Editing always uses the existing form.
      if (project) {
        setWizardStep("form");
      } else {
        setWizardStep("describe");
      }
      setWizardDescription("");
      setSuggestStatus("idle");
      setSuggestError(null);
      setSuggestion(null);
      setReviewToneSummary("");
      setReviewPreferWords([]);
      setReviewAvoidWords([]);
      setPreferAddInput("");
      setAvoidAddInput("");
      setReviewIndustry("");
      setReviewSubIndustry("");
      setSourceExpanded(false);
    } else {
      autosave.reset();
    }
  }, [open, project, form]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const { unsubscribe } = form.watch((values, { name: fieldName }) => {
      if (!fieldName) return;
      // Clear AI-suggested badge for this field once the user edits it
      const aiKeys: AiFieldKey[] = ["purpose", "toneOfVoice", "audience", "brandGuidelines", "ctaStyle", "postingCadence"];
      if ((aiKeys as string[]).includes(fieldName)) {
        setAiFilledFields((prev) => {
          if (!prev.has(fieldName as AiFieldKey)) return prev;
          const next = new Set(prev);
          next.delete(fieldName as AiFieldKey);
          return next;
        });
      }
      if (!isEditing) return;
      const parsed = autosaveSchema.safeParse(values);
      if (!parsed.success) return;
      autosave.trigger(parsed.data as ProjectFormValues);
    });

    return () => unsubscribe();
  }, [isEditing, project?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGenerate = async () => {
    setGenStatus("loading");
    setGenError(null);

    try {
      let body: Record<string, string> = { locale };

      if (genMode === "cv" && cvFile) {
        // Read as base64 to avoid binary proxy issues
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            // result is "data:application/pdf;base64,<data>" — strip prefix
            const b64 = result.split(",")[1] ?? "";
            resolve(b64);
          };
          reader.onerror = () => reject(new Error("Failed to read file"));
          reader.readAsDataURL(cvFile);
        });
        body = { ...body, fileBase64: base64, fileName: cvFile.name };
      } else if (genMode === "linkedin" && linkedinUrl.trim()) {
        body = { ...body, linkedinUrl: linkedinUrl.trim() };
      }

      const res = await fetch("/api/brand-identity/generate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const errMsg = (body as { error?: string }).error ?? "";

        if (res.status === 422 && errMsg.toLowerCase().includes("enough")) {
          setGenError(genMode === "linkedin" ? big.errorLinkedIn : big.errorTooShort);
        } else if (res.status === 422) {
          setGenError(big.errorNoMaterial);
        } else {
          setGenError(big.errorGeneral);
        }
        setGenStatus("error");
        return;
      }

      const data = await res.json() as {
        purpose: string;
        toneOfVoice: string;
        audience: string;
        brandGuidelines: string;
        ctaStyle: string;
      };

      form.setValue("purpose", data.purpose, { shouldDirty: true });
      form.setValue("toneOfVoice", data.toneOfVoice, { shouldDirty: true });
      // Audience from AI goes into custom chips, predefined chips reset
      // Split on commas, filter to only valid short labels (max 30 chars / 4 words), de-duplicate
      const aiChipsRaw = data.audience
        ? data.audience.split(",").map((s: string) => s.trim()).filter(isValidAudienceChip)
        : [];
      const aiChips = [...new Set(aiChipsRaw)];
      setAudienceSelectedChips([]);
      setAudienceCustomChips(aiChips);
      form.setValue("audience", aiChips.join(", "), { shouldDirty: true, shouldValidate: true });
      form.setValue("brandGuidelines", data.brandGuidelines, { shouldDirty: true });
      form.setValue("ctaStyle", data.ctaStyle, { shouldDirty: true });

      setGenStatus("success");
      setWasGenerated(true);
      if (isEditing && project) {
        const currentValues = form.getValues();
        const parsed = autosaveSchema.safeParse(currentValues);
        if (parsed.success) {
          const brandSourcePayload: Record<string, string | null> = {
            brandSourceMode: genMode !== "manual" ? genMode : null,
            brandSourceLinkedinUrl: genMode === "linkedin" ? (linkedinUrl.trim() || null) : null,
            brandSourceCvFilename: genMode === "cv" ? (cvFile ? cvFile.name : (persistedCvFilename || null)) : null,
          };
          silentUpdateRef.current({ id: project.id, data: { ...parsed.data, ...brandSourcePayload } });
        }
      }
    } catch {
      setGenError(big.errorGeneral);
      setGenStatus("error");
    }
  };

  const handleIndustryPrefill = async () => {
    const industryTrim = industry.trim();
    if (!industryTrim) {
      setGenError(big.industryEmpty);
      setGenStatus("error");
      return;
    }
    setGenStatus("loading");
    setGenError(null);

    try {
      const res = await fetch("/api/brand-identity/industry-prefill", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          industry: industryTrim,
          extraContext: form.getValues("manualContext") || undefined,
          market: selectedMarket === "international" ? "international" : "danish",
          locale,
        }),
      });

      if (!res.ok) {
        setGenError(big.industryErrorGeneral);
        setGenStatus("error");
        return;
      }

      const data = await res.json() as {
        purpose: string;
        toneOfVoice: string;
        audience: string;
        brandGuidelines: string;
        ctaStyle: string;
        postingCadence: "low" | "consistent" | "high";
        calendarRelevance: Record<string, "relevant" | "not_relevant" | "neutral">;
      };

      const filled = new Set<AiFieldKey>();
      form.setValue("purpose", data.purpose, { shouldDirty: true });
      filled.add("purpose");
      form.setValue("toneOfVoice", data.toneOfVoice, { shouldDirty: true });
      filled.add("toneOfVoice");
      form.setValue("brandGuidelines", data.brandGuidelines, { shouldDirty: true });
      filled.add("brandGuidelines");
      form.setValue("ctaStyle", data.ctaStyle, { shouldDirty: true });
      filled.add("ctaStyle");

      // Audience → custom chips
      const aiChipsRaw = data.audience
        ? data.audience.split(",").map((s) => s.trim()).filter(isValidAudienceChip)
        : [];
      const aiChips = [...new Set(aiChipsRaw)];
      setAudienceSelectedChips([]);
      setAudienceCustomChips(aiChips);
      form.setValue("audience", aiChips.join(", "), { shouldDirty: true, shouldValidate: true });
      filled.add("audience");

      // Cadence
      if (data.postingCadence === "low" || data.postingCadence === "consistent" || data.postingCadence === "high") {
        setSelectedCadence(data.postingCadence);
        form.setValue("postingCadence", data.postingCadence, { shouldDirty: true });
        filled.add("postingCadence");
      }

      setCalendarRelevance(data.calendarRelevance ?? null);
      setKeptEventIds(new Set());

      // Defer setting AI-filled flags until after form watchers process the writes,
      // so the watcher's "clear-on-edit" logic doesn't immediately drop them.
      setTimeout(() => setAiFilledFields(filled), 0);

      setGenStatus("success");
      setWasGenerated(true);
    } catch {
      setGenError(big.industryErrorGeneral);
      setGenStatus("error");
    }
  };

  const canGenerate =
    genStatus !== "loading" &&
    ((genMode === "cv" && cvFile !== null) ||
      (genMode === "linkedin" && linkedinUrl.trim().length > 5) ||
      (genMode === "industry" && industry.trim().length > 1));

  const applySuggestionToForm = useCallback((s: ProjectSuggestion) => {
    form.setValue("purpose", s.purpose, { shouldDirty: true });
    form.setValue("toneOfVoice", s.toneOfVoice, { shouldDirty: true });
    form.setValue("brandGuidelines", s.brandGuidelines, { shouldDirty: true });
    form.setValue("ctaStyle", s.ctaStyle, { shouldDirty: true });

    const aiChips = [...new Set(
      (s.audience ?? []).map((a) => a.trim()).filter(isValidAudienceChip),
    )];
    setAudienceSelectedChips([]);
    setAudienceCustomChips(aiChips);
    form.setValue("audience", aiChips.join(", "), { shouldDirty: true, shouldValidate: true });

    const market: MarketOption = s.recommendedMarket === "international" ? "international" : "dansk";
    setSelectedMarket(market);
    form.setValue("markets", market, { shouldDirty: true });

    const cad: CadenceOption = s.postingCadence === "low" || s.postingCadence === "high" ? s.postingCadence : "consistent";
    setSelectedCadence(cad);
    form.setValue("postingCadence", cad, { shouldDirty: true });

    setCalendarRelevance(s.calendarRelevance ?? null);
    setKeptEventIds(new Set());

    const filled = new Set<AiFieldKey>([
      "purpose", "toneOfVoice", "audience", "brandGuidelines", "ctaStyle", "postingCadence",
    ]);
    setTimeout(() => setAiFilledFields(filled), 0);

    setReviewToneSummary(s.toneSummary ?? "");
    setReviewPreferWords(s.preferWords ?? []);
    setReviewAvoidWords(s.avoidWords ?? []);
    setReviewIndustry(s.inferredIndustry ?? "");
    setReviewSubIndustry(s.inferredSubIndustry ?? "");
    setIndustry(s.inferredIndustry ?? "");

    // Seed manualContext with extra suggestion context (explanation + content angles)
    // so it persists into the project for downstream generation.
    const ctxParts: string[] = [];
    if (s.explanation?.trim()) ctxParts.push(s.explanation.trim());
    if (s.contentAngles && s.contentAngles.length > 0) {
      ctxParts.push(`Content angles: ${s.contentAngles.join(" · ")}`);
    }
    if (s.geography && s.geography !== s.recommendedMarket) {
      ctxParts.push(`Geography: ${s.geography}`);
    }
    const seedCtx = ctxParts.join("\n\n");
    if (seedCtx) {
      const current = form.getValues("manualContext") ?? "";
      if (!current.trim()) {
        form.setValue("manualContext", seedCtx, { shouldDirty: true });
      }
    }
  }, [form]);

  const handleSuggestProject = useCallback(async () => {
    const name = form.getValues("name").trim();
    if (!name) {
      setSuggestError(aiSetup.nameRequired);
      setSuggestStatus("error");
      return;
    }
    if (wizardDescription.trim().length < 10) {
      setSuggestError(aiSetup.descriptionTooShort);
      setSuggestStatus("error");
      return;
    }
    setSuggestStatus("loading");
    setSuggestError(null);

    try {
      const res = await fetch("/api/projects/suggest", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: wizardDescription.trim(),
          name,
          locale,
          sourceMaterial: {
            ...(sourceWebsite.trim() ? { website: sourceWebsite.trim() } : {}),
            ...(sourceLinkedin.trim() ? { linkedin: sourceLinkedin.trim() } : {}),
            ...(sourceExtra.trim() ? { extra: sourceExtra.trim() } : {}),
          },
        }),
      });
      if (!res.ok) {
        setSuggestError(aiSetup.errorGeneric);
        setSuggestStatus("error");
        return;
      }
      const data = (await res.json()) as ProjectSuggestion;
      setSuggestion(data);
      applySuggestionToForm(data);
      setWasGenerated(true);
      setSuggestStatus("success");
      setWizardStep("review");
    } catch {
      setSuggestError(aiSetup.errorGeneric);
      setSuggestStatus("error");
    }
  }, [form, wizardDescription, locale, aiSetup, applySuggestionToForm, sourceWebsite, sourceLinkedin, sourceExtra]);

  const handleSkipToManual = useCallback(() => {
    if (wizardDescription.trim()) {
      const current = form.getValues("manualContext") ?? "";
      const next = current ? `${current}\n\n${wizardDescription.trim()}` : wizardDescription.trim();
      form.setValue("manualContext", next, { shouldDirty: true });
    }
    setWizardStep("form");
  }, [form, wizardDescription]);

  const onSubmit = async (values: ProjectFormValues) => {
    const nameLower = values.name.trim().toLowerCase();
    if (!isEditing) {
      const duplicate = projects?.some(
        (p: Project) => p.name.trim().toLowerCase() === nameLower
      );
      if (duplicate) {
        form.setError("name", { message: pd.brandNameDuplicate });
        return;
      }
    } else if (project) {
      const duplicate = projects?.some(
        (p: Project) =>
          p.id !== project.id && p.name.trim().toLowerCase() === nameLower
      );
      if (duplicate) {
        form.setError("name", { message: pd.brandNameDuplicate });
        return;
      }
    }

    // Build calendarOverride from AI calendar relevance + seasonalNote + customEventSuggestions
    // for the selected market. Preserve overrides for the other market.
    type CalMarket = {
      hideEvents?: string[];
      seasonLabel?: string;
      cadenceNote?: string;
      customEvents?: { name: string; note?: string; cadence?: "normal" | "increase" | "reduce" | "pause" }[];
    };
    let calendarOverridePayload: Record<string, CalMarket> | null | undefined;
    const hasCalRel = calendarRelevance && Object.keys(calendarRelevance).length > 0;
    const hasSeasonal = !!suggestion?.seasonalNote?.trim();
    const hasCustomEvents = !!suggestion?.customEventSuggestions?.length;
    if (hasCalRel || hasSeasonal || hasCustomEvents) {
      const marketKey = selectedMarket === "international" ? "international" : "danish";
      const otherKey = marketKey === "danish" ? "international" : "danish";
      const existing = (project?.calendarOverride ?? {}) as Record<string, CalMarket>;
      const existingHide = new Set([...(existing[marketKey]?.hideEvents ?? [])]);
      if (calendarRelevance) {
        Object.entries(calendarRelevance)
          .filter(([k, v]) => v === "not_relevant" && !keptEventIds.has(k))
          .forEach(([k]) => existingHide.add(k));
      }
      const allowedCadence = new Set(["normal", "increase", "reduce", "pause"]);
      const customEvents = (suggestion?.customEventSuggestions ?? [])
        .map((e) => ({
          name: e.name,
          ...(e.note ? { note: e.note } : {}),
          ...(e.cadence && allowedCadence.has(e.cadence)
            ? { cadence: e.cadence as "normal" | "increase" | "reduce" | "pause" }
            : {}),
        }))
        .filter((e) => e.name);
      const mergedExistingCustom = existing[marketKey]?.customEvents ?? [];
      const seenNames = new Set(mergedExistingCustom.map((e) => e.name.toLowerCase()));
      const combinedCustom = [...mergedExistingCustom];
      for (const e of customEvents) {
        if (!seenNames.has(e.name.toLowerCase())) {
          combinedCustom.push(e);
          seenNames.add(e.name.toLowerCase());
        }
      }
      const marketEntry: CalMarket = {
        ...(existing[marketKey] ?? {}),
        ...(existingHide.size > 0 ? { hideEvents: Array.from(existingHide) } : {}),
        ...(suggestion?.seasonalNote?.trim()
          ? { seasonLabel: suggestion.seasonalNote.trim().slice(0, 200) }
          : {}),
        ...(combinedCustom.length > 0 ? { customEvents: combinedCustom } : {}),
      };
      const merged: Record<string, CalMarket> = {};
      if (existing[otherKey]) merged[otherKey] = existing[otherKey];
      if (Object.keys(marketEntry).length > 0) merged[marketKey] = marketEntry;
      calendarOverridePayload = Object.keys(merged).length > 0 ? merged : null;
    }

    // Build toneOverride from AI suggestion (review step) if present
    let toneOverridePayload: ToneOverride | null | undefined;
    if (suggestion) {
      const marketKey = selectedMarket === "international" ? "international" : "danish";
      const otherKey = marketKey === "danish" ? "international" : "danish";
      const existing = (project?.toneOverride ?? {}) as ToneOverride;
      const entry: NonNullable<ToneOverride["danish"]> = {
        ...(reviewToneSummary.trim() ? { summary: reviewToneSummary.trim() } : {}),
        ...(reviewPreferWords.length > 0 ? { prefer: reviewPreferWords.slice(0, 12) } : {}),
        ...(reviewAvoidWords.length > 0 ? { avoid: reviewAvoidWords.slice(0, 12) } : {}),
      };
      const merged: ToneOverride = {};
      if (existing[otherKey]) merged[otherKey] = existing[otherKey];
      if (Object.keys(entry).length > 0) merged[marketKey] = entry;
      toneOverridePayload = Object.keys(merged).length > 0 ? merged : null;
    }

    const payload = {
      ...values,
      sourceWebsite: sourceWebsite || undefined,
      sourceLinkedin: sourceLinkedin || undefined,
      sourceExtra: sourceExtra || undefined,
      competitor1: competitors[0] || undefined,
      competitor2: competitors[1] || undefined,
      inspiration1: inspirations[0] || undefined,
      inspiration2: inspirations[1] || undefined,
      industry: genMode === "industry"
        ? (industry.trim() || (isEditing ? null : undefined))
        : (industry.trim() || (isEditing ? null : undefined)),
      brandSourceMode: genMode !== "manual" ? genMode : (isEditing ? null : undefined),
      brandSourceLinkedinUrl: genMode === "linkedin" ? (linkedinUrl.trim() || (isEditing ? null : undefined)) : (isEditing ? null : undefined),
      brandSourceCvFilename: genMode === "cv"
        ? (cvFile ? cvFile.name : (persistedCvFilename || (isEditing ? null : undefined)))
        : (isEditing ? null : undefined),
      ...(calendarOverridePayload !== undefined ? { calendarOverride: calendarOverridePayload } : {}),
      ...(toneOverridePayload !== undefined ? { toneOverride: toneOverridePayload } : {}),
      ...(reviewIndustry.trim() ? { industry: reviewIndustry.trim() } : {}),
    };

    try {
      if (isEditing && project) {
        await updateProject({ id: project.id, data: payload });
      } else {
        await createProject({ data: payload as CreateProjectBody });
      }
      onOpenChange(false);
    } catch {
      // handled by mutation toasts
    }
  };

  const isPending = isCreating || isUpdating;
  const isGenerating = genStatus === "loading";

  const fieldDefs = [
    { key: "purpose" as const, minH: "min-h-[140px]", infoKey: "hvadLaverDu" as const },
    { key: "toneOfVoice" as const, minH: "min-h-[130px]", infoKey: "hvordanLyderDu" as const },
    { key: "audience" as const, minH: "min-h-[130px]", infoKey: "primaerMaalgruppe" as const },
  ] as const;

  const modeButtons = [
    { id: "industry" as GenMode, label: big.modeIndustry, icon: Brain },
    { id: "cv" as GenMode, label: big.modeCV, icon: Upload },
    { id: "linkedin" as GenMode, label: big.modeLinkedIn, icon: Linkedin },
  ];

  const watchedName = form.watch("name");
  const hasName = watchedName?.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-[800px] mx-4 sm:mx-auto bg-card border border-border/60 shadow-xl rounded-2xl p-0 overflow-hidden">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col max-h-[92vh]"
        >
          <DialogHeader className="px-4 sm:px-6 py-4 border-b bg-muted/30 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded-md bg-brand-muted flex items-center justify-center shrink-0">
                <Brain className="w-3.5 h-3.5 text-brand" />
              </div>
              <DialogTitle className="text-base font-semibold">
                {isEditing
                  ? pd.editTitle
                  : wizardStep === "describe"
                    ? aiSetup.describeTitle
                    : wizardStep === "review"
                      ? aiSetup.reviewTitle
                      : pd.createTitle}
              </DialogTitle>
              {!isEditing && !wasGenerated && initialValues?.purpose && (
                <InfoPopover content={pd.prefillNote} />
              )}
              {isEditing && (
                <div className="shrink-0">
                  <AutosaveBadge
                    status={autosave.status}
                    savedLabel={t.saveSignal}
                    savingLabel={pd.saving}
                    errorLabel={pd.autoSaveError}
                  />
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
              {pd.headerDesc}
            </p>
            {wasGenerated && (
              <div className="mt-2.5 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20 text-[11px] text-green-700 dark:text-green-400 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                {big.successNote}
              </div>
            )}
          </DialogHeader>

          {/* ── ONE unified scroll container for all body content ── */}
          <div className="flex-1 min-h-0 overflow-y-auto">

          {!isEditing && wizardStep === "describe" && (
            <div className="px-4 sm:px-6 py-5 space-y-5">
              {/* Brand name (required before AI suggest) */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {pd.brandNameLabel}
                  </Label>
                </div>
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

              {/* Description for AI */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {aiSetup.descriptionLabel}
                </Label>
                <Textarea
                  value={wizardDescription}
                  onChange={(e) => {
                    setWizardDescription(e.target.value);
                    if (suggestStatus === "error") {
                      setSuggestStatus("idle");
                      setSuggestError(null);
                    }
                  }}
                  placeholder={aiSetup.descriptionPlaceholder}
                  rows={5}
                  maxLength={2000}
                  className="bg-background text-sm placeholder:text-muted-foreground/40 resize-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {aiSetup.descriptionHelp}
                  </p>
                  {voiceSupported && (
                    <button
                      type="button"
                      onClick={() => { if (suggestStatus === "error") { setSuggestStatus("idle"); setSuggestError(null); } toggleVoice(); }}
                      disabled={voiceTranscribing}
                      className={
                        "shrink-0 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg border text-[11px] font-medium transition-all min-h-[44px] min-w-[44px] " +
                        (voiceListening
                          ? "bg-red-600 text-white border-red-600"
                          : voiceTranscribing
                            ? "bg-brand/10 text-brand border-brand/40"
                            : "bg-background text-foreground/70 border-border hover:border-brand hover:text-brand")
                      }
                      aria-label={voiceListening ? aiSetup.stopRecording : aiSetup.recordVoice}
                    >
                      {voiceListening ? (
                        <>
                          <span className="w-2.5 h-2.5 rounded-sm bg-white animate-pulse" />
                          {aiSetup.stopRecording}
                        </>
                      ) : voiceTranscribing ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          {aiSetup.transcribing}
                        </>
                      ) : (
                        <>
                          <Mic className="w-3 h-3" />
                          {aiSetup.recordVoice}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Optional source material — collapsed by default */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setSourceExpanded((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-dashed border-border/60 bg-muted/20 text-xs text-muted-foreground hover:border-brand/40 hover:text-foreground transition-colors"
                >
                  <span className="flex items-center gap-2">
                    {sourceExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    <span className="font-semibold">{aiSetup.sourceTitle}</span>
                    <span className="text-[10px] uppercase tracking-wider opacity-60">{aiSetup.sourceOptional}</span>
                  </span>
                  <span className="text-[11px]">
                    {sourceExpanded ? aiSetup.sourceHide : aiSetup.sourceShow}
                  </span>
                </button>
                {sourceExpanded && (
                  <div className="bg-muted/30 border border-border/60 rounded-xl p-3 space-y-2.5">
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {aiSetup.sourceHelp}
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-muted-foreground">
                          {aiSetup.sourceWebsiteLabel}
                        </Label>
                        <Input
                          type="url"
                          inputMode="url"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          autoComplete="url"
                          placeholder="https://..."
                          value={sourceWebsite}
                          onChange={(e) => setSourceWebsite(e.target.value)}
                          className="bg-background text-xs placeholder:text-muted-foreground/40"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-muted-foreground">
                          {aiSetup.sourceLinkedinLabel}
                        </Label>
                        <Input
                          type="url"
                          inputMode="url"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          autoComplete="url"
                          placeholder="https://..."
                          value={sourceLinkedin}
                          onChange={(e) => setSourceLinkedin(e.target.value)}
                          className="bg-background text-xs placeholder:text-muted-foreground/40"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-[11px] font-semibold text-muted-foreground">
                          {aiSetup.sourceExtraLabel}
                        </Label>
                        <Input
                          type="url"
                          inputMode="url"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          autoComplete="url"
                          placeholder="https://..."
                          value={sourceExtra}
                          onChange={(e) => setSourceExtra(e.target.value)}
                          className="bg-background text-xs placeholder:text-muted-foreground/40"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {suggestStatus === "error" && suggestError && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-destructive/8 border border-destructive/20 text-xs text-destructive">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{suggestError}</span>
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <Button
                  type="button"
                  onClick={handleSuggestProject}
                  disabled={suggestStatus === "loading"}
                  className="flex items-center gap-1.5 bg-primary text-primary-foreground shadow-sm"
                  size="sm"
                >
                  {suggestStatus === "loading" ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {aiSetup.generating}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {aiSetup.generateBtn}
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  onClick={handleSkipToManual}
                  className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
                >
                  {aiSetup.skipManual}
                </button>
              </div>
            </div>
          )}

          {!isEditing && wizardStep === "review" && suggestion && (() => {
            const sug = suggestion;
            const calendar = selectedMarket === "international" ? INTERNATIONAL_CALENDAR : DANISH_CALENDAR;
            const nameById = new Map(calendar.map((ev) => [ev.id, locale === "da" ? ev.nameDa : ev.nameEn]));
            const hidden = Object.entries(calendarRelevance ?? {})
              .filter(([id, v]) => v === "not_relevant" && nameById.has(id) && !keptEventIds.has(id));
            const relevant = Object.entries(calendarRelevance ?? {})
              .filter(([id, v]) => (v === "relevant" || keptEventIds.has(id)) && nameById.has(id));
            const confidenceLabel = sug.confidence < 0.4 ? aiSetup.confidenceLow : sug.confidence < 0.7 ? aiSetup.confidenceMedium : aiSetup.confidenceHigh;

            const removePrefer = (w: string) => setReviewPreferWords((prev) => prev.filter((x) => x !== w));
            const addPrefer = () => {
              const v = preferAddInput.trim();
              if (!v || reviewPreferWords.includes(v)) { setPreferAddInput(""); return; }
              setReviewPreferWords((prev) => [...prev, v].slice(0, 12));
              setPreferAddInput("");
            };
            const removeAvoid = (w: string) => setReviewAvoidWords((prev) => prev.filter((x) => x !== w));
            const addAvoid = () => {
              const v = avoidAddInput.trim();
              if (!v || reviewAvoidWords.includes(v)) { setAvoidAddInput(""); return; }
              setReviewAvoidWords((prev) => [...prev, v].slice(0, 12));
              setAvoidAddInput("");
            };

            const toggleEventHidden = (id: string) => {
              setCalendarRelevance((prev) => {
                const next = { ...(prev ?? {}) };
                next[id] = next[id] === "not_relevant" ? "relevant" : "not_relevant";
                return next;
              });
              setKeptEventIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                return next;
              });
            };

            return (
              <div className="px-4 sm:px-6 py-5 space-y-5">
                <p className="text-xs text-muted-foreground leading-relaxed">{aiSetup.reviewSubtitle}</p>

                {/* Industry */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.industryLabel}</Label>
                    <Input value={reviewIndustry} onChange={(e) => setReviewIndustry(e.target.value)} className="bg-background text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.subIndustryLabel}</Label>
                    <Input value={reviewSubIndustry} onChange={(e) => setReviewSubIndustry(e.target.value)} className="bg-background text-sm" />
                  </div>
                </div>

                {/* Market */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.marketLabel}</Label>
                  <div className="flex gap-2">
                    {(["dansk", "international"] as MarketOption[]).map((m) => {
                      const active = selectedMarket === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => selectMarket(m)}
                          className={`px-4 py-1.5 rounded-full text-xs font-semibold border-2 transition-colors duration-150 ${
                            active ? "border-brand bg-brand/10 text-brand" : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                          }`}
                        >
                          {m === "dansk" ? pd.marketsDansk : pd.marketsInternational}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Audience */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.audienceLabel}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {audienceCustomChips.map((chip) => (
                      <span key={chip} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border-2 border-brand/30 bg-brand/5 text-foreground">
                        {chip}
                        <button type="button" onClick={() => removeAudienceCustomChip(chip)} className="text-muted-foreground hover:text-foreground">
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Cadence */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.cadenceLabel}</Label>
                  <div className="flex gap-2 flex-wrap">
                    {CADENCE_OPTIONS.map((c) => {
                      const active = selectedCadence === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => selectCadence(c)}
                          className={`px-4 py-1.5 rounded-full text-xs font-semibold border-2 transition-colors duration-150 ${
                            active ? "border-brand bg-brand/10 text-brand" : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                          }`}
                        >
                          {pd.cadenceOptions[c].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tone summary */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.toneSummaryLabel}</Label>
                  <Textarea
                    value={reviewToneSummary}
                    onChange={(e) => setReviewToneSummary(e.target.value)}
                    rows={3}
                    className="bg-background text-sm resize-none"
                  />
                </div>

                {/* Prefer / Avoid words */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.preferLabel}</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {reviewPreferWords.map((w) => (
                        <span key={w} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border-2 border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200 dark:border-emerald-900">
                          {w}
                          <button type="button" onClick={() => removePrefer(w)} className="hover:text-foreground">
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <Input
                        value={preferAddInput}
                        onChange={(e) => setPreferAddInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPrefer(); } }}
                        placeholder={aiSetup.chipPlaceholder}
                        className="h-8 text-xs bg-background"
                        maxLength={60}
                      />
                      <Button type="button" size="sm" variant="outline" onClick={addPrefer}>
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.avoidLabel}</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {reviewAvoidWords.map((w) => (
                        <span key={w} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border-2 border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200 dark:border-rose-900">
                          {w}
                          <button type="button" onClick={() => removeAvoid(w)} className="hover:text-foreground">
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <Input
                        value={avoidAddInput}
                        onChange={(e) => setAvoidAddInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAvoid(); } }}
                        placeholder={aiSetup.chipPlaceholder}
                        className="h-8 text-xs bg-background"
                        maxLength={60}
                      />
                      <Button type="button" size="sm" variant="outline" onClick={addAvoid}>
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Calendar relevance */}
                {(hidden.length > 0 || relevant.length > 0) && (
                  <div className="space-y-3">
                    {hidden.length > 0 && (
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.calendarHiddenTitle}</Label>
                        <p className="text-[10px] text-muted-foreground/80">{aiSetup.calendarHiddenHelp}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {hidden.map(([id]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => toggleEventHidden(id)}
                              className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border border-brand/30 bg-background text-muted-foreground line-through hover:text-foreground hover:border-brand/60"
                            >
                              {nameById.get(id)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {relevant.length > 0 && (
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.calendarRelevantTitle}</Label>
                        <p className="text-[10px] text-muted-foreground/80">{aiSetup.calendarRelevantHelp}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {relevant.map(([id]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => toggleEventHidden(id)}
                              className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200 dark:border-emerald-900 hover:opacity-80"
                            >
                              <Check className="w-2.5 h-2.5" />
                              {nameById.get(id)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Seasonal note */}
                {sug.seasonalNote && (
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.seasonalNoteLabel}</Label>
                    <p className="text-xs text-foreground bg-muted/40 border border-border/60 rounded-lg px-3 py-2 leading-relaxed">{sug.seasonalNote}</p>
                  </div>
                )}

                {/* Content angles */}
                {sug.contentAngles.length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{aiSetup.contentAnglesLabel}</Label>
                    <ul className="text-xs text-foreground space-y-1 pl-4 list-disc">
                      {sug.contentAngles.map((a, i) => (<li key={i}>{a}</li>))}
                    </ul>
                  </div>
                )}

                {/* Confidence + explanation */}
                <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-brand/5 border border-brand/20">
                  <Brain className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-foreground">
                      {aiSetup.confidenceLabel}: {confidenceLabel} ({Math.round(sug.confidence * 100)}%)
                    </p>
                    {sug.explanation && (
                      <p className="text-[11px] text-muted-foreground leading-relaxed">{sug.explanation}</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {(isEditing || wizardStep === "form") && (
          <div className="px-4 sm:px-6 py-5 space-y-6">
            {/* Brand name — always first */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {pd.brandNameLabel}
                </Label>
                <InfoModal title={t.infoModals.fields.navnPaaRolle.title} body={t.infoModals.fields.navnPaaRolle.body} />
              </div>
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

            {/* Market selection — Dansk / International (single choice) */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {pd.marketsLabel}
                </Label>
                <InfoModal title={t.infoModals.fields.primaertMarked.title} body={t.infoModals.fields.primaertMarked.body} />
              </div>
              <div className="flex gap-2">
                {(["dansk", "international"] as MarketOption[]).map((market) => {
                  const label = market === "dansk" ? pd.marketsDansk : pd.marketsInternational;
                  const isActive = selectedMarket === market;
                  return (
                    <button
                      key={market}
                      type="button"
                      onClick={() => selectMarket(market)}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold border-2 transition-colors duration-150 ${
                        isActive
                          ? "border-brand bg-brand/10 text-brand"
                          : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Market context preview — live data from the market intelligence library */}
              <MarketContextCompact market={selectedMarket} />
              {project && (
                <MarketContextEditor project={project} market={selectedMarket} />
              )}
            </div>

            {/* Posting cadence — low / consistent / high */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {pd.cadenceLabel}
                </Label>
                {aiFilledFields.has("postingCadence") && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-brand/10 text-brand border border-brand/30">
                    <Brain className="w-2.5 h-2.5" />
                    {big.aiSuggestedBadge}
                  </span>
                )}
              </div>
              <div className="flex gap-2 flex-wrap">
                {(CADENCE_OPTIONS).map((cadence) => {
                  const option = pd.cadenceOptions[cadence];
                  const isActive = selectedCadence === cadence;
                  return (
                    <button
                      key={cadence}
                      type="button"
                      onClick={() => selectCadence(cadence)}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold border-2 transition-colors duration-150 ${
                        isActive
                          ? "border-brand bg-brand/10 text-brand"
                          : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {pd.cadenceOptions[selectedCadence].desc}
              </p>
            </div>

            {/* Brand Identity Generation Section */}
              <div className="space-y-3">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {big.microcopy}
                </p>

                {/* Mode chooser */}
                <div className="flex gap-2">
                  {modeButtons.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setGenMode(id);
                        setGenStatus("idle");
                        setGenError(null);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border-2 transition-colors ${
                        genMode === id
                          ? "border-brand text-brand bg-brand/10"
                          : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      {label}
                    </button>
                  ))}
                </div>

                {/* CV upload zone */}
                {genMode === "cv" && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {big.cvLabel}
                      </span>
                      <InfoPopover content={big.cvInfoText} />
                    </div>
                    {(cvFile || persistedCvFilename) ? (
                      <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-muted/50 border border-border">
                        <div className="flex items-center gap-2 text-xs text-foreground min-w-0">
                          <FileText className="w-3.5 h-3.5 text-brand shrink-0" />
                          <span className="truncate font-medium">{cvFile ? cvFile.name : persistedCvFilename}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setCvFile(null); setPersistedCvFilename(null); setGenStatus("idle"); setGenError(null); }}
                          className="ml-2 text-muted-foreground hover:text-foreground transition-colors shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex flex-col items-center justify-center gap-1.5 px-4 py-5 rounded-lg border-2 border-border border-dashed text-muted-foreground hover:border-brand hover:text-brand transition-colors bg-background"
                      >
                        <Upload className="w-4 h-4" />
                        <span className="text-xs font-medium">{big.cvDrop}</span>
                        <span className="text-[10px] text-muted-foreground/60">{big.cvHint}</span>
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,application/pdf,text/plain"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        setCvFile(f);
                        setGenStatus("idle");
                        setGenError(null);
                        e.target.value = "";
                      }}
                    />
                  </div>
                )}

                {/* Industry input */}
                {genMode === "industry" && (() => {
                  const allSuggestions = (big as typeof big & { industrySuggestions: readonly string[] }).industrySuggestions;
                  const query = industry.trim().toLowerCase();
                  const exactMatch = allSuggestions.some((s) => s.toLowerCase() === query);
                  const filtered = (query.length === 0
                    ? allSuggestions
                    : allSuggestions.filter((s) => s.toLowerCase().includes(query))
                  ).slice(0, 8);
                  const showDropdown = industrySuggestionsOpen && filtered.length > 0 && !(exactMatch && filtered.length === 1);
                  const pickSuggestion = (s: string) => {
                    setIndustry(s);
                    setIndustrySuggestionsOpen(false);
                    setIndustryActiveIndex(-1);
                    setGenStatus("idle");
                    setGenError(null);
                  };
                  return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {big.industryLabel}
                      </span>
                      <InfoPopover content={big.industryInfoText} />
                    </div>
                    <div className="relative">
                      <Input
                        type="text"
                        placeholder={big.industryPlaceholder}
                        value={industry}
                        onChange={(e) => {
                          setIndustry(e.target.value);
                          setIndustrySuggestionsOpen(true);
                          setIndustryActiveIndex(-1);
                          setGenStatus("idle");
                          setGenError(null);
                        }}
                        onFocus={() => setIndustrySuggestionsOpen(true)}
                        onBlur={() => setTimeout(() => setIndustrySuggestionsOpen(false), 150)}
                        onKeyDown={(e) => {
                          if (!showDropdown) return;
                          if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setIndustryActiveIndex((i) => (i + 1) % filtered.length);
                          } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setIndustryActiveIndex((i) => (i <= 0 ? filtered.length - 1 : i - 1));
                          } else if (e.key === "Enter" && industryActiveIndex >= 0) {
                            e.preventDefault();
                            pickSuggestion(filtered[industryActiveIndex]);
                          } else if (e.key === "Escape") {
                            setIndustrySuggestionsOpen(false);
                          }
                        }}
                        role="combobox"
                        aria-expanded={showDropdown}
                        aria-autocomplete="list"
                        autoComplete="off"
                        maxLength={200}
                        className="bg-background font-medium placeholder:text-muted-foreground/40"
                      />
                      {showDropdown && (
                        <ul
                          role="listbox"
                          aria-label={(big as typeof big & { industrySuggestionsLabel: string }).industrySuggestionsLabel}
                          className="absolute z-50 mt-1 w-full max-h-60 overflow-auto rounded-md border border-border bg-popover py-1 shadow-md"
                        >
                          {filtered.map((s, i) => (
                            <li
                              key={s}
                              role="option"
                              aria-selected={i === industryActiveIndex}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                pickSuggestion(s);
                              }}
                              onMouseEnter={() => setIndustryActiveIndex(i)}
                              className={`px-3 py-1.5 text-xs cursor-pointer ${i === industryActiveIndex ? "bg-accent text-accent-foreground" : "text-foreground"}`}
                            >
                              {s}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground/70 leading-relaxed">{big.industryHelp}</p>
                  </div>
                  );
                })()}

                {/* LinkedIn URL input */}
                {genMode === "linkedin" && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {big.linkedinLabel}
                      </span>
                      <InfoPopover content={big.linkedinInfoText} />
                    </div>
                    <Input
                      type="url"
                      placeholder={big.linkedinPlaceholder}
                      value={linkedinUrl}
                      onChange={(e) => {
                        setLinkedinUrl(e.target.value);
                        setGenStatus("idle");
                        setGenError(null);
                      }}
                      className="bg-background font-medium placeholder:text-muted-foreground/40"
                    />
                  </div>
                )}

                {/* Generate button + error + trust note */}
                {genMode !== "manual" && (
                  <div className="space-y-2">
                    {genStatus === "error" && genError && (
                      <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-destructive/8 border border-destructive/20 text-xs text-destructive">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{genError}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        onClick={genMode === "industry" ? handleIndustryPrefill : handleGenerate}
                        disabled={!canGenerate || isGenerating}
                        className="flex items-center gap-1.5 bg-primary text-primary-foreground shadow-sm"
                        size="sm"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {genMode === "industry" ? big.industrySuggesting : big.generating}
                          </>
                        ) : genStatus === "success" ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {big.retryBtn}
                          </>
                        ) : (
                          genMode === "industry" ? big.industrySuggestBtn : big.generateBtn
                        )}
                      </Button>
                      {(genStatus === "error" || genStatus === "success") && (
                        <button
                          type="button"
                          onClick={() => setGenMode("manual")}
                          className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
                        >
                          {big.manualBtn}
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground/60 leading-relaxed">
                      {big.trustNote}
                    </p>
                  </div>
                )}

                {/* AI-suggested calendar hides — preview chips, click to keep */}
                {genMode === "industry" && calendarRelevance && (() => {
                  const calendar = selectedMarket === "international" ? INTERNATIONAL_CALENDAR : DANISH_CALENDAR;
                  const nameById = new Map(calendar.map((ev) => [ev.id, locale === "da" ? ev.nameDa : ev.nameEn]));
                  const proposed = Object.entries(calendarRelevance)
                    .filter(([, v]) => v === "not_relevant")
                    .map(([id]) => ({ id, name: nameById.get(id) ?? id }));
                  if (proposed.length === 0) return null;
                  const remaining = proposed.filter((p) => !keptEventIds.has(p.id)).length;
                  return (
                    <div className="space-y-2 px-3 py-2.5 rounded-lg bg-brand/5 border border-brand/20">
                      <div className="flex items-start gap-2">
                        <Brain className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-semibold text-foreground leading-snug">
                            {(big as typeof big & { aiHidEventsTitle: string }).aiHidEventsTitle.replace("{count}", String(remaining))}
                          </p>
                          <p className="text-[10px] text-muted-foreground leading-relaxed">
                            {(big as typeof big & { aiHidEventsHelp: string }).aiHidEventsHelp}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {proposed.map((p) => {
                          const kept = keptEventIds.has(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() =>
                                setKeptEventIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(p.id)) next.delete(p.id);
                                  else next.add(p.id);
                                  return next;
                                })
                              }
                              title={kept ? undefined : (big as typeof big & { aiHidEventsKeep: string }).aiHidEventsKeep}
                              className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                                kept
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-300"
                                  : "border-brand/30 bg-background text-muted-foreground line-through hover:text-foreground hover:border-brand/60"
                              }`}
                            >
                              {kept && <Check className="w-2.5 h-2.5" />}
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

            {/* Divider — shown once name is set, or after AI generation */}
            {(hasName || wasGenerated) && (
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
            )}

            {/* Brand identity fields — locked until name is given (bypassed if AI has generated content) */}
            <div className={`space-y-6 transition-opacity duration-200 ${!hasName && !wasGenerated ? "opacity-30 pointer-events-none select-none" : ""} ${isGenerating ? "opacity-40 pointer-events-none" : ""}`}>
              {fieldDefs.map((f) => {
                const fieldT = pd.fields[f.key];
                if (f.key === "audience") {
                  const pdExt = pd as typeof pd & { audienceChips: readonly string[]; audienceAddPlaceholder: string; audienceAddButton: string; audienceAddLabel: string };
                  return (
                    <div key={f.key} className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {fieldT.label}
                        </Label>
                        <InfoModal title={t.infoModals.fields[f.infoKey].title} body={t.infoModals.fields[f.infoKey].body} />
                        {aiFilledFields.has("audience") && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-brand/10 text-brand border border-brand/30">
                            <Brain className="w-2.5 h-2.5" />
                            {big.aiSuggestedBadge}
                          </span>
                        )}
                      </div>
                      {/* Chips row: predefined toggles + custom chips + plus button */}
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {(pdExt.audienceChips as readonly string[]).map((chip) => {
                          const active = audienceSelectedChips.includes(chip);
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => toggleAudienceChip(chip)}
                              className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                                active
                                  ? "bg-brand text-brand-foreground border-brand font-medium"
                                  : "bg-background border-border/60 text-foreground/60 hover:border-brand/40 hover:text-brand hover:bg-brand/5"
                              }`}
                            >
                              {chip}
                            </button>
                          );
                        })}
                        {/* Custom chips with delete */}
                        {audienceCustomChips.map((chip) => (
                          <span
                            key={chip}
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border bg-brand/10 border-brand/40 text-brand font-medium"
                          >
                            {chip}
                            <button
                              type="button"
                              onClick={() => removeAudienceCustomChip(chip)}
                              className="hover:text-destructive transition-colors ml-0.5"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                        {/* add custom chip — prominent labeled button */}
                        {!showAudienceInput && (
                          <button
                            type="button"
                            onClick={() => { setShowAudienceInput(true); setTimeout(() => audienceInputRef.current?.focus(), 0); }}
                            className="text-xs px-3 py-1 rounded-full border-2 border-dashed border-brand/50 text-brand font-semibold flex items-center gap-1 hover:border-brand hover:bg-brand/5 transition-all"
                          >
                            <Plus className="w-3 h-3 shrink-0" />
                            {pdExt.audienceAddButton}
                          </button>
                        )}
                      </div>
                      {/* Expandable input row */}
                      {showAudienceInput && (
                        <div className="flex gap-2">
                          <input
                            ref={audienceInputRef}
                            type="text"
                            value={audienceAddInput}
                            onChange={(e) => setAudienceAddInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") { e.preventDefault(); addAudienceCustomChip(audienceAddInput); }
                              if (e.key === "Escape") { setShowAudienceInput(false); setAudienceAddInput(""); }
                            }}
                            onBlur={() => { if (!audienceAddInput.trim()) setShowAudienceInput(false); }}
                            placeholder={pdExt.audienceAddPlaceholder}
                            className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-brand/40 bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-brand/30 focus:border-brand/60 transition-colors"
                            autoFocus
                          />
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => addAudienceCustomChip(audienceAddInput)}
                            className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors ${audienceAddInput.trim() ? "bg-brand text-white hover:bg-brand/90" : "bg-muted text-muted-foreground cursor-default"}`}
                          >
                            {pdExt.audienceAddLabel}
                          </button>
                        </div>
                      )}
                      {form.formState.errors.audience && (
                        <p className="text-xs text-destructive">
                          {form.formState.errors.audience.message}
                        </p>
                      )}
                    </div>
                  );
                }
                return (
                  <div key={f.key} className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {fieldT.label}
                      </Label>
                      <InfoModal title={t.infoModals.fields[f.infoKey].title} body={t.infoModals.fields[f.infoKey].body} />
                      {(aiFilledFields.has(f.key as AiFieldKey)) && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-brand/10 text-brand border border-brand/30">
                          <Brain className="w-2.5 h-2.5" />
                          {big.aiSuggestedBadge}
                        </span>
                      )}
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

            {/* ── Kildemateriale ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-muted text-muted-foreground shrink-0">
                  <Globe className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground/70">
                  {pd.sections.sourceText}
                </span>
                <InfoModal
                  title={t.infoModals.sourceText.title}
                  body={t.infoModals.sourceText.body}
                  secondary={t.infoModals.sourceText.secondary}
                />
                <span className="text-[10px] font-normal normal-case tracking-normal text-muted-foreground/45">Valgfri</span>
              </div>
              <div className="bg-muted/40 border border-border/80 rounded-xl p-4 space-y-3">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {pd.sections.sourceTextIntro}
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold text-muted-foreground">{pd.website}</Label>
                    <Input
                      type="url"
                      placeholder="https://..."
                      value={sourceWebsite}
                      onChange={(e) => setSourceWebsite(e.target.value)}
                      className="bg-background text-sm placeholder:text-muted-foreground/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold text-muted-foreground">{pd.linkedinProfile}</Label>
                    <Input
                      type="url"
                      placeholder="https://..."
                      value={sourceLinkedin}
                      onChange={(e) => setSourceLinkedin(e.target.value)}
                      className="bg-background text-sm placeholder:text-muted-foreground/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold text-muted-foreground">{pd.cvLabel}</Label>
                    <button
                      type="button"
                      onClick={() => openFeaturePriority()}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-border/60 bg-background/60 text-xs text-muted-foreground/50 hover:border-brand/40 hover:text-muted-foreground/70 hover:bg-brand/3 transition-all duration-150 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span>{pd.uploadComingSoon}</span>
                    </button>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold text-muted-foreground">{pd.otherLink}</Label>
                    <Input
                      type="url"
                      placeholder="https://..."
                      value={sourceExtra}
                      onChange={(e) => setSourceExtra(e.target.value)}
                      className="bg-background text-sm placeholder:text-muted-foreground/40"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ── Konkurrenter ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-muted text-muted-foreground shrink-0">
                  <Link2 className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground/70">
                  {pd.sections.competitors}
                </span>
                <InfoModal
                  title={t.infoModals.competitors.title}
                  body={t.infoModals.competitors.body}
                  secondary={t.infoModals.competitors.secondary}
                />
                <span className="text-[10px] font-normal normal-case tracking-normal text-muted-foreground/45">Valgfri</span>
              </div>
              <div className="bg-muted/40 border border-border/80 rounded-xl p-4 space-y-3">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {pd.sections.competitorsIntro}
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {competitors.map((val, i) => (
                    <div key={i} className="space-y-1">
                      <Label className="text-[11px] font-semibold text-muted-foreground">
                        {pd.competitorLabel} {i + 1}
                      </Label>
                      <Input
                        type="url"
                        placeholder="https://..."
                        value={val}
                        onChange={(e) => {
                          const next = [...competitors];
                          next[i] = e.target.value;
                          setCompetitors(next);
                        }}
                        className="bg-background text-sm placeholder:text-muted-foreground/40"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Inspiration ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-muted text-muted-foreground shrink-0">
                  <Users className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground/70">
                  {pd.sections.inspiration}
                </span>
                <InfoModal
                  title={t.infoModals.inspiration.title}
                  body={t.infoModals.inspiration.body}
                  secondary={t.infoModals.inspiration.secondary}
                />
                <span className="text-[10px] font-normal normal-case tracking-normal text-muted-foreground/45">Valgfri</span>
              </div>
              <div className="bg-muted/40 border border-border/80 rounded-xl p-4 space-y-3">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {pd.sections.inspirationIntro}
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {inspirations.map((val, i) => (
                    <div key={i} className="space-y-1">
                      <Label className="text-[11px] font-semibold text-muted-foreground">
                        {pd.inspirationLabel} {i + 1}
                      </Label>
                      <Input
                        type="url"
                        placeholder="https://..."
                        value={val}
                        onChange={(e) => {
                          const next = [...inspirations];
                          next[i] = e.target.value;
                          setInspirations(next);
                        }}
                        className="bg-background text-sm placeholder:text-muted-foreground/40"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Designmanual ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-muted text-muted-foreground shrink-0">
                  <ImageIcon className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground/70">
                  {pd.sections.brandGuide}
                </span>
                <InfoModal
                  title={t.infoModals.brandGuide.title}
                  body={t.infoModals.brandGuide.body}
                  secondary={t.infoModals.brandGuide.secondary}
                />
                <span className="text-[10px] font-normal normal-case tracking-normal text-muted-foreground/45">Valgfri</span>
              </div>
              <div className="bg-muted/40 border border-border/80 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">{pd.brandGuideInputHint}</span>
                  <button
                    type="button"
                    onClick={() => brandGuideInputRef.current?.click()}
                    disabled={brandGuideUploading}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-border/60 rounded-lg px-2.5 py-1.5 hover:bg-muted/60 transition-all disabled:opacity-50"
                  >
                    {brandGuideUploading
                      ? <Loader2 className="w-3 h-3 animate-spin" />
                      : <Upload className="w-3 h-3" />}
                    {brandGuideUploading ? pd.extractingText : pd.uploadFile}
                  </button>
                  <input
                    ref={brandGuideInputRef}
                    type="file"
                    accept=".pdf,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleBrandGuideUpload(file);
                    }}
                  />
                </div>
                <Textarea
                  {...form.register("brandGuidelines")}
                  placeholder={pd.brandGuidePlaceholder}
                  rows={5}
                  className="bg-background text-sm placeholder:text-muted-foreground/40 resize-none"
                />
              </div>
            </div>

            {/* ── Manuel kontekst ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-muted text-muted-foreground shrink-0">
                  <Info className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground/70">
                  {pd.sections.manualContext}
                </span>
                <span className="text-[10px] font-normal normal-case tracking-normal text-muted-foreground/45">Valgfri</span>
              </div>
              <div className="bg-muted/40 border border-border/80 rounded-xl p-4 space-y-2">
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {pd.manualContextHint}
                </p>
                <Textarea
                  {...form.register("manualContext")}
                  placeholder={pd.manualContextPlaceholder}
                  rows={5}
                  className="bg-background text-sm placeholder:text-muted-foreground/40 resize-none"
                />
              </div>
            </div>

          </div>
          )}{/* end px-6 py-5 content */}
          </div>{/* end unified scroll wrapper */}

          <DialogFooter className="px-4 sm:px-6 py-4 border-t bg-muted/30 shrink-0 flex gap-2">
            {!isEditing && wizardStep === "describe" && (
              <>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="bg-card hover:bg-muted">
                  {pd.cancel}
                </Button>
              </>
            )}
            {!isEditing && wizardStep === "review" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setWizardStep("describe"); setSuggestStatus("idle"); }}
                  className="bg-card hover:bg-muted"
                >
                  {aiSetup.backBtn}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSuggestProject}
                  disabled={suggestStatus === "loading"}
                  className="bg-card hover:bg-muted"
                >
                  {suggestStatus === "loading" ? aiSetup.regenerating : aiSetup.regenerateBtn}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWizardStep("form")}
                  className="bg-card hover:bg-muted"
                >
                  {aiSetup.customizeBtn}
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-primary text-primary-foreground shadow-sm"
                >
                  {isPending ? aiSetup.creating : aiSetup.createBtn}
                </Button>
              </>
            )}
            {(isEditing || wizardStep === "form") && (
              <>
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
                  disabled={isPending || isGenerating}
                  className="bg-primary text-primary-foreground shadow-sm"
                >
                  {isPending
                    ? pd.saving
                    : isEditing
                      ? pd.save
                      : pd.create}
                </Button>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
