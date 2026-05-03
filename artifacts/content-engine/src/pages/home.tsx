import {
  useGenerateContent,
  useCreateGeneration,
  useListGenerations,
  getListGenerationsQueryKey,
  useUpdateProject,
  getListProjectsQueryKey,
  GenerateContentBodyCtaPreset,
  GeneratedContentItem,
  ContentOutputRequest,
  GenerateContentBodyLanguage,
} from "@workspace/api-client-react";
import { buildMigrationPatch, markMigrated } from "@/lib/migrate-brainpooling";
import { Sidebar } from "@/components/sidebar";
import { GeneratorForm } from "@/components/generator-form";
import { MarketContextHero } from "@/components/market-context-hero";
import { MobileInstallCard } from "@/components/mobile-install-card";
import { ResultCard } from "@/components/result-card";
import { ExportButton } from "@/components/export-button";
import { OnboardingModal, useOnboarding } from "@/components/onboarding-modal";
import { ProjectChooser, useProjectSetup, PROJECT_PREFILLS, type ProjectPrefills } from "@/components/project-chooser";
import { useListProjects } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, RefreshCw, Sparkles, AlertTriangle, CheckCircle2, RotateCcw, Pencil, ArrowRight, Repeat2, LayoutGrid, Wand2, Zap, X, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useI18n } from "@/i18n/use-i18n";
import { useState, useRef, useEffect, useMemo, useCallback, lazy, Suspense } from "react";

const HistoryPanel = lazy(() =>
  import("@/components/history-panel").then((m) => ({ default: m.HistoryPanel })),
);
const HistoryBottomPanels = lazy(() =>
  import("@/components/history-bottom-panels").then((m) => ({ default: m.HistoryBottomPanels })),
);
const UpgradeDialog = lazy(() =>
  import("@/components/upgrade-dialog").then((m) => ({ default: m.UpgradeDialog })),
);
import { useQueryClient } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AutosaveBadge } from "@/components/autosave-badge";
import { useQuickStart, isQuickStartDone, isHintDismissed, dismissHint } from "@/hooks/use-quick-start";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent } from "@/components/ui/sheet";

const TYPE_LABELS: Record<string, string> = {
  linkedin_post: "LinkedIn",
  x_post: "X Post",
  facebook_post: "Facebook",
  presentation_outline: "Presentation",
  content_pack: "Content Pack",
  linkedin_angles: "LinkedIn Angles",
  newsletter_post: "Newsletter",
};

type GroupedResults = {
  language: "danish" | "english";
  byType: { type: string; label: string; items: GeneratedContentItem[] }[];
}[];

function groupResults(
  items: GeneratedContentItem[],
  language: GenerateContentBodyLanguage
): GroupedResults {
  const langs: Array<"danish" | "english"> =
    language === "both"
      ? ["danish", "english"]
      : [language as "danish" | "english"];

  return langs.map((lang) => {
    const langItems = items.filter((item) => item.language === lang);
    const typeOrder = [...new Set(langItems.map((i) => i.type))];
    return {
      language: lang,
      byType: typeOrder.map((type) => ({
        type,
        label: TYPE_LABELS[type] || type,
        items: langItems.filter((i) => i.type === type),
      })),
    };
  });
}

export default function Home() {
  // ── New-user detection (synchronous — must run before hooks) ─────────────────
  // When the user completes email verification, auth-page sets 'ce-just-verified'
  // in sessionStorage. We pre-set onboarding keys here so modals never fire.
  if (typeof window !== "undefined" && sessionStorage.getItem("ce-just-verified") === "1") {
    sessionStorage.removeItem("ce-just-verified");
    localStorage.setItem("ce-onboarding-done", "1");
    localStorage.setItem("ce-project-chosen", "1");
  }

  const { t, locale } = useI18n();
  const { user, refreshUsage, generationLimitsEnabled } = useAuth();
  const [activeProjectId, setActiveProjectId] = useLocalStorage<number | null>(
    "ce-active-project",
    null
  );
  const [results, setResults] = useState<GeneratedContentItem[]>([]);
  const [lastLanguage, setLastLanguage] =
    useState<GenerateContentBodyLanguage>("english");
  const [lastInputText, setLastInputText] = useState<string>("");
  const [lastCtaPreset, setLastCtaPreset] = useState<GenerateContentBodyCtaPreset | null>(null);
  const [lastOutputs, setLastOutputs] = useState<ContentOutputRequest[]>([]);
  const [lastPreferredPostType, setLastPreferredPostType] = useState<string | undefined>(undefined);
  const [lastChannel, setLastChannel] = useState<string | undefined>(undefined);
  const [adjustingKey, setAdjustingKey] = useState<string | null>(null);
  const [danishifyingKey, setDanishifyingKey] = useState<string | null>(null);
  const [undoMap, setUndoMap] = useState<Record<string, string>>({});
  const undoTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const clearUndo = useCallback((key: string) => {
    const t = undoTimersRef.current[key];
    if (t) {
      clearTimeout(t);
      delete undoTimersRef.current[key];
    }
    setUndoMap((m) => {
      if (!(key in m)) return m;
      const n = { ...m };
      delete n[key];
      return n;
    });
  }, []);

  const captureUndo = useCallback((key: string, prevContent: string) => {
    const existing = undoTimersRef.current[key];
    if (existing) clearTimeout(existing);
    undoTimersRef.current[key] = setTimeout(() => {
      delete undoTimersRef.current[key];
      setUndoMap((m) => {
        if (!(key in m)) return m;
        const n = { ...m };
        delete n[key];
        return n;
      });
    }, 30_000);
    setUndoMap((m) => ({ ...m, [key]: prevContent }));
  }, []);

  useEffect(() => {
    const timers = undoTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  }, []);

  const handleUndo = useCallback((item: GeneratedContentItem) => {
    const key = `${item.language}-${item.type}-${item.index}`;
    const prev = undoMap[key];
    if (!prev) return;
    setResults((rs) =>
      rs.map((r) =>
        r.language === item.language && r.type === item.type && r.index === item.index
          ? { ...r, content: prev }
          : r
      )
    );
    clearUndo(key);
  }, [undoMap, clearUndo]);
  const [lastGenerationId, setLastGenerationId] = useState<number | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyDetailOpen, setHistoryDetailOpen] = useState(false);
  const [formReuseKey, setFormReuseKey] = useState(0);
  const { toast } = useToast();

  const { data: projects } = useListProjects();
  const activeProject = projects?.find((p) => p.id === activeProjectId) ?? null;
  const queryClient = useQueryClient();
  const generateMutation = useGenerateContent();
  const createGenerationMutation = useCreateGeneration();
  const updateProjectMutation = useUpdateProject();
  const migrationAttemptedRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!activeProject) return;
    if (migrationAttemptedRef.current.has(activeProject.id)) return;
    migrationAttemptedRef.current.add(activeProject.id);
    const patch = buildMigrationPatch({
      id: activeProject.id,
      toneOverride: activeProject.toneOverride ?? null,
    });
    if (!patch) return;
    updateProjectMutation
      .mutateAsync({ id: activeProject.id, data: patch })
      .then(() => {
        markMigrated(activeProject.id);
        void queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      })
      .catch(() => {
        migrationAttemptedRef.current.delete(activeProject.id);
      });
  }, [activeProject, updateProjectMutation, queryClient]);

  const { isChosen, getStoredProject } = useProjectSetup();
  const [showProjectChooser, setShowProjectChooser] = useState(false);
  const [projectPrefills, setProjectPrefills] = useState<ProjectPrefills | null>(null);

  const activeRole = getStoredProject() ?? undefined;

  // Compute post type performance scores from history for hook ordering (scoped to active role)
  const { data: generationsHistory } = useListGenerations(activeRole ? { roleSlug: activeRole } : undefined);
  const postTypeScores = useMemo(() => {
    if (!generationsHistory) return {};
    const acc: Record<string, { sum: number; count: number }> = {};
    for (const gen of generationsHistory) {
      const pt = gen.postType;
      const sig = gen.performanceSignal;
      if (!pt || !sig) continue;
      if (!acc[pt]) acc[pt] = { sum: 0, count: 0 };
      acc[pt].sum += sig === "overperformer" ? 2 : sig === "underperformer" ? -1 : 0;
      acc[pt].count++;
    }
    // Only return scores for types with ≥2 evaluated posts (avoid noise from single data points)
    return Object.fromEntries(
      Object.entries(acc)
        .filter(([, { count }]) => count >= 2)
        .map(([pt, { sum, count }]) => [pt, sum / count])
    );
  }, [generationsHistory]);

  // ── Quick Start ─────────────────────────────────────────────────────────────
  const { isInitializing, justInitialized } = useQuickStart({
    projects,
    setActiveProjectId: (id) => setActiveProjectId(id),
    locale,
  });
  // Show hint for returning users whose quick-start already ran, or after the
  // hook completes for brand-new users (justInitialized goes true exactly once).
  const [showQuickHint, setShowQuickHint] = useState(
    () => isQuickStartDone() && !isHintDismissed()
  );
  useEffect(() => {
    if (justInitialized && !isHintDismissed()) setShowQuickHint(true);
  }, [justInitialized]);

  // Onboarding
  const onboarding = useOnboarding();
  // Increment to tell Sidebar to open its new-project dialog
  const [openNewProjectKey, setOpenNewProjectKey] = useState(0);

  // Save status indicator for the generator form (localStorage saves are instant; this is UX feedback only)
  const [formSaveStatus, setFormSaveStatus] = useState<"saved" | "typing">("saved");
  const formSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleFormAnyChange = useCallback(() => {
    setFormSaveStatus("typing");
    if (formSaveTimerRef.current) clearTimeout(formSaveTimerRef.current);
    formSaveTimerRef.current = setTimeout(() => setFormSaveStatus("saved"), 1000);
  }, []);

  const handleOnboardingClose = () => {
    onboarding.dismiss();
    if (!isChosen() && projects !== undefined && projects.length === 0) setShowProjectChooser(true);
  };

  useEffect(() => {
    const stored = getStoredProject();
    if (stored && PROJECT_PREFILLS[stored]) {
      setProjectPrefills(PROJECT_PREFILLS[stored]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const localeDemoText = useMemo(() => {
    const proj = getStoredProject();
    if (!proj) return projectPrefills?.demoInputText;
    const rd = t.form.roleDemoTexts as Record<string, string>;
    return rd[proj] ?? projectPrefills?.demoInputText;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectPrefills, t]);

  const localeProjectPrefills = useMemo(() => {
    if (!projectPrefills) return null;
    const proj = getStoredProject();
    if (!proj) return projectPrefills;
    const pd = (t.form.rolePrefillData as Record<string, Record<string, string>>)[proj];
    if (!pd) return projectPrefills;
    return { ...projectPrefills, ...pd };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectPrefills, t]);

  // Upgrade dialog state
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeMode, setUpgradeMode] = useState<"entering-limited" | "limited" | "locked">("limited");
  const [showAhaBanner, setShowAhaBanner] = useState(false);
  const prevTierRef = useRef(user?.tier);

  useEffect(() => {
    if (!generationLimitsEnabled) return;
    const prev = prevTierRef.current;
    const current = user?.tier;
    prevTierRef.current = current;

    if (prev === "trial" && current === "limited") {
      setUpgradeMode("entering-limited");
      setUpgradeOpen(true);
    } else if (prev === "limited" && current === "locked") {
      setUpgradeMode("locked");
      setUpgradeOpen(true);
    }
  }, [user?.tier, generationLimitsEnabled]);

  const rawTier = user?.tier ?? "trial";
  const tier = generationLimitsEnabled ? rawTier : (rawTier === "locked" || rawTier === "limited" ? "trial" : rawTier);
  const isLimited = generationLimitsEnabled && tier === "limited";
  const isLocked = generationLimitsEnabled && tier === "locked";
  const canExport = !generationLimitsEnabled || tier === "trial" || tier === "pro" || tier === "promo";

  const handleSelectProject = (id: number) => {
    // Pre-seed locale-aware demo text into localStorage before the form mounts
    if (id && localeDemoText) {
      try {
        const key = `ce-form-${id}`;
        const saved = localStorage.getItem(key);
        const parsed = saved ? JSON.parse(saved) : {};
        if (!parsed.inputText) {
          localStorage.setItem(key, JSON.stringify({ ...parsed, inputText: localeDemoText, inputSource: "demo" }));
        }
      } catch {}
    }
    setActiveProjectId(id === 0 ? null : id);
    setResults([]);
    setShowResults(false);
    setShowHistory(false);
    setHistoryDetailOpen(false);
  };

  const handleShowHistory = () => {
    setShowHistory(true);
    setShowResults(false);
    setHistoryDetailOpen(false);
  };

  const handleReuseInput = (
    projectId: number,
    _projectName: string,
    inputText: string
  ) => {
    try {
      const key = `ce-form-${projectId}`;
      const existing = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(key, JSON.stringify({ ...existing, inputText, inputSource: "user" }));
    } catch {
      // non-critical
    }
    setActiveProjectId(projectId);
    setFormReuseKey((k) => k + 1);
    setShowHistory(false);
    setHistoryDetailOpen(false);
    setShowResults(false);
  };

  const handleGenerate = async (data: {
    inputText: string;
    language: GenerateContentBodyLanguage;
    ctaPreset: GenerateContentBodyCtaPreset | null;
    outputs: ContentOutputRequest[];
    preferredPostType?: string;
    channel?: string;
  }) => {
    if (!activeProjectId || !activeProject) return;
    // Dismiss first-run hint
    if (showQuickHint) { setShowQuickHint(false); dismissHint(); }
    setLastLanguage(data.language);
    setLastInputText(data.inputText);
    setLastCtaPreset(data.ctaPreset);
    setLastOutputs(data.outputs);
    setLastPreferredPostType(data.preferredPostType);
    setLastChannel(data.channel);
    setLastGenerationId(null);

    try {
      const response = await generateMutation.mutateAsync({
        data: {
          projectId: activeProjectId,
          inputText: data.inputText,
          language: data.language,
          ...(data.ctaPreset ? { ctaPreset: data.ctaPreset } : {}),
          ...(data.preferredPostType ? { preferredPostType: data.preferredPostType } : {}),
          ...(data.channel ? { channel: data.channel } : {}),
          outputs: data.outputs,
        },
      });
      setResults(response.items);
      setShowResults(true);
      setShowAhaBanner(true);

      // Refresh usage so tier transitions are detected
      await refreshUsage();

      createGenerationMutation.mutate(
        {
          data: {
            projectId: activeProjectId,
            projectName: activeProject.name,
            inputText: data.inputText,
            language: data.language,
            outputs: response.items,
            roleSlug: getStoredProject() ?? undefined,
            channel: data.channel ?? undefined,
          },
        },
        {
          onSuccess: (created) => {
            if (created?.id) setLastGenerationId(created.id);
            queryClient.invalidateQueries({ queryKey: getListGenerationsQueryKey(getStoredProject() ? { roleSlug: getStoredProject()! } : undefined) });
          },
        },
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      const isTrialLocked = typeof err === "object" && err !== null && "code" in err
        ? (err as { code?: string }).code === "TRIAL_LOCKED"
        : message.includes("Trial");

      if (isTrialLocked) {
        setUpgradeMode("locked");
        setUpgradeOpen(true);
      } else {
        toast({
          title: t.generationFailed,
          description: message || t.generationFailedDesc,
          variant: "destructive",
        });
      }
    }
  };

  const handleHookSelect = async (hookText: string, hookType: string) => {
    if (!lastGenerationId) return;
    try {
      await fetch(`${import.meta.env.BASE_URL}api/generations/${lastGenerationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          selectedHook: hookText || null,
          selectedHookType: hookType || null,
        }),
      });
    } catch {
      // silent
    }
  };

  const handleAdjust = async (item: GeneratedContentItem, percent: number) => {
    if (!activeProjectId || !lastInputText) return;
    const key = `${item.language}-${item.type}-${item.index}`;
    const prevContent = item.content;
    setAdjustingKey(key);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/content/adjust`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: activeProjectId,
          type: item.type,
          inputText: lastInputText,
          language: item.language,
          lengthPercent: percent,
          ...(lastCtaPreset ? { ctaPreset: lastCtaPreset } : {}),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { content: string; type: string; language: string };
      setResults((prev) =>
        prev.map((r) =>
          r.language === item.language && r.type === item.type && r.index === item.index
            ? { ...r, content: data.content }
            : r
        )
      );
      if (data.content !== prevContent) captureUndo(key, prevContent);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      toast({ title: t.generationFailed, description: message, variant: "destructive" });
    } finally {
      setAdjustingKey(null);
    }
  };

  const handleDanishify = async (item: GeneratedContentItem, currentContent: string) => {
    if (!activeProjectId) return;
    const key = `${item.language}-${item.type}-${item.index}`;
    const prevContent = currentContent;
    setDanishifyingKey(key);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/content/danishify`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: activeProjectId,
          type: item.type,
          currentContent,
          language: item.language,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { content: string };
      setResults((prev) =>
        prev.map((r) =>
          r.language === item.language && r.type === item.type && r.index === item.index
            ? { ...r, content: data.content }
            : r
        )
      );
      if (data.content !== prevContent) captureUndo(key, prevContent);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      toast({ title: t.resultCard.danishifyFailed, description: message, variant: "destructive" });
    } finally {
      setDanishifyingKey(null);
    }
  };

  const projectMarketsLower = (activeProject?.markets ?? "").toLowerCase();
  const danishMarketActive = projectMarketsLower.includes("dansk") || projectMarketsLower.includes("danish");

  const grouped = groupResults(results, lastLanguage);
  const isBoth = lastLanguage === "both";

  const [sidebarBillingOpen, setSidebarBillingOpen] = useState(false);
  const isMobile = useIsMobile();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorage("ce-sidebar-collapsed", false);

  useEffect(() => {
    if (!isMobile) setMobileMenuOpen(false);
  }, [isMobile]);

  const handleSelectProjectMobile = (id: number) => {
    handleSelectProject(id);
    setMobileMenuOpen(false);
  };

  const handleShowHistoryMobile = () => {
    handleShowHistory();
    setMobileMenuOpen(false);
  };

  const sidebarProps = {
    activeProjectId,
    onSelectProject: isMobile ? handleSelectProjectMobile : handleSelectProject,
    onShowHistory: isMobile ? handleShowHistoryMobile : handleShowHistory,
    historyActive: showHistory,
    rolePrefills: localeProjectPrefills,
    onRoleChange: () => setShowProjectChooser(true),
    openNewProjectKey,
    onUpgrade: () => setSidebarBillingOpen(true),
  };

  return (
    <div className="h-screen overflow-hidden bg-background flex flex-col">
      <AppHeader
        billingOpenExternal={sidebarBillingOpen}
        onBillingOpenExternalChange={setSidebarBillingOpen}
        onMobileMenuToggle={() => setMobileMenuOpen((v) => !v)}
        activeProjectName={activeProject?.name}
        onShowHistory={isMobile ? handleShowHistoryMobile : handleShowHistory}
        historyActive={showHistory}
      />
      <div className="flex flex-1 min-w-0 overflow-hidden">
      <div className="flex flex-1 min-w-0 w-full max-w-[1440px] mx-auto h-full">

        {/* ── Mobile sidebar drawer ─────────────────────────────── */}
        {isMobile && (
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetContent side="left" className="w-[85vw] max-w-[320px] p-0">
              <Sidebar {...sidebarProps} />
            </SheetContent>
          </Sheet>
        )}

        {/* ── Col 1: Navigation / Sidebar — hidden on mobile ──── */}
        <div
          className={`hidden md:flex shrink-0 border-r border-border/60 overflow-hidden flex-col transition-[width] duration-200 ease-in-out ${sidebarCollapsed ? "w-0 border-r-0" : "w-1/3"}`}
        >
          {!sidebarCollapsed && <Sidebar {...sidebarProps} />}
        </div>

        {/* Sidebar collapse/expand toggle */}
        <div className="hidden md:flex items-start pt-3 -ml-px z-10">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 rounded-r-lg border border-l-0 border-border/50 bg-card hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
            title={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* ── Col 2: Main content ───────────────────────────────── */}
        <main className="flex-1 min-w-0 overflow-hidden flex flex-col relative">
        {showHistory ? (
          <div className="absolute inset-0 overflow-y-auto">
            <Suspense fallback={null}>
              {!historyDetailOpen && (
                <div>
                  <HistoryBottomPanels
                    postTypeScores={postTypeScores}
                    generationsHistory={generationsHistory}
                    activeProject={activeProject}
                  />
                </div>
              )}
              <div>
                <HistoryPanel
                  onClose={() => { setShowHistory(false); setHistoryDetailOpen(false); }}
                  onReuseInput={handleReuseInput}
                  hideAnalysisSections
                  onDetailViewChange={setHistoryDetailOpen}
                  onUpgrade={() => setSidebarBillingOpen(true)}
                />
              </div>
            </Suspense>
          </div>
        ) : isInitializing ? (
          <div className="flex-1 flex items-center justify-center p-12">
            <div className="flex flex-col items-center gap-4">
              <span className="w-8 h-8 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">{t.quickStartInitializing}</p>
            </div>
          </div>
        ) : !activeProject ? (
          <div className="flex-1 overflow-y-auto p-6 sm:p-12">
            <div className="max-w-sm md:max-w-2xl lg:max-w-3xl mx-auto text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-brand-muted flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6 text-brand" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold">{t.home.empty.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {t.home.empty.description}
                </p>
              </div>
              <div className="text-left bg-card border border-border/60 rounded-xl p-4 space-y-2.5">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {t.home.empty.howItWorks}
                </p>
                {t.home.empty.steps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-muted text-muted-foreground text-[11px] font-bold flex items-center justify-center shrink-0 mt-px">
                      {i + 1}
                    </span>
                    <span className="text-sm text-foreground/70">{step}</span>
                  </div>
                ))}
              </div>
              <div className="text-left">
                <MobileInstallCard />
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ── Quick-start first-run hint ─────────────────────────────── */}
            <AnimatePresence>
              {showQuickHint && !showResults && (
                <motion.div
                  key="quick-hint"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                  className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 bg-brand/[0.06] border-b border-brand/15"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Zap className="w-3.5 h-3.5 text-brand shrink-0" />
                    <p className="text-[13px] font-medium text-foreground/80 truncate">
                      {t.quickStartHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setShowQuickHint(false); dismissHint(); }}
                    className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Persistent save signal ───────────────────────────────────── */}
            <div className="shrink-0 px-3 sm:px-4 py-1.5 border-b border-border/40 flex items-center gap-2">
              <AutosaveBadge
                status={formSaveStatus}
                savedLabel={t.saveSignal}
                savingLabel={t.projectDialog.saving}
              />
            </div>

            <AnimatePresence mode="wait">
            {!showResults ? (
              <motion.div
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2 }}
                className="flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="mx-auto w-full max-w-[640px] md:max-w-[840px] lg:max-w-[1100px]">
                <div className="px-3 sm:px-5 pt-4">
                  <MarketContextHero
                    marketsRaw={activeProject.markets}
                    toneOverride={(activeProject as any).toneOverride ?? null}
                    calendarOverride={(activeProject as any).calendarOverride ?? null}
                  />
                </div>
                <GeneratorForm
                  key={`${activeProjectId}-${formReuseKey}`}
                  project={activeProject}
                  onGenerate={handleGenerate}
                  isGenerating={generateMutation.isPending}
                  demoInputText={localeDemoText}
                  onAnyChange={handleFormAnyChange}
                  onUpgrade={() => setSidebarBillingOpen(true)}
                />
                <div className="px-3 sm:px-5 pb-5">
                  <MobileInstallCard compact />
                </div>
                </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="results"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                className="flex-1 flex flex-col overflow-hidden relative"
              >
                {generateMutation.isPending && (
                  <div className="absolute inset-0 bg-background/70 backdrop-blur-sm z-30 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                      <span className="w-7 h-7 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />
                      <p className="text-sm font-medium text-muted-foreground">{t.home.regenerating}</p>
                    </div>
                  </div>
                )}
                {/* Results header */}
                <div className="border-b border-border/50 bg-card/80 shrink-0">
                  {/* Top row: title + actions */}
                  <div className="px-3 sm:px-4 py-3 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-4">
                    <div className="min-w-0">
                      <p className="text-sm sm:text-base font-bold text-foreground leading-tight">{t.home.resultsTitle}</p>
                      <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate">
                        {t.home.resultsSubtitle} ·{" "}
                        {isBoth
                          ? t.home.languageBoth
                          : lastLanguage === "danish"
                          ? t.home.languageDanish
                          : t.home.languageEnglish}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      {(isLimited || isLocked) && (
                        <button
                          type="button"
                          onClick={() => {
                            setUpgradeMode(isLocked ? "locked" : "limited");
                            setUpgradeOpen(true);
                          }}
                          className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-900 transition-colors px-2.5 py-1.5 bg-amber-50 border border-amber-200/60 rounded-lg"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {t.sidebar.upgrade}
                        </button>
                      )}
                      {canExport && (
                        <ExportButton
                          items={results}
                          projectName={activeProject.name}
                          language={lastLanguage}
                        />
                      )}
                      {/* Hidden until regeneration feature is fully implemented */}
                      {false && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setResults([]);
                          setShowResults(false);
                          setShowAhaBanner(false);
                        }}
                        className="shrink-0 gap-1.5 text-sm h-8"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t.home.regenerate}
                      </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => { setShowResults(false); setShowAhaBanner(false); }}
                        className="shrink-0 gap-1.5 text-sm h-8"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {t.home.back}
                      </Button>
                    </div>
                  </div>
                  {/* Quality signals strip */}
                  <div className="px-3 sm:px-4 pb-3 flex items-center gap-2 sm:gap-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      {t.home.qualitySignals.map((signal) => (
                        <span
                          key={signal}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 rounded-full px-2.5 py-0.5"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {signal}
                        </span>
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground ml-auto shrink-0 hidden sm:block">
                      {t.home.reassuranceText}
                    </p>
                  </div>
                </div>

                {/* Limited mode banner */}
                {isLimited && (
                  <div className="px-3 sm:px-4 py-2 bg-amber-50/80 border-b border-amber-200/50 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
                    <p className="text-xs text-amber-800">
                      {(user?.generationsUsed ?? 0) >= 9
                        ? t.trial.limitedBannerSingular
                        : t.trial.limitedBannerPlural.replace("{left}", String(Math.max(0, 10 - (user?.generationsUsed ?? 0))))}
                    </p>
                    <button
                      type="button"
                      onClick={() => { setUpgradeMode("limited"); setUpgradeOpen(true); }}
                      className="text-[11px] font-semibold text-amber-700 hover:text-amber-900 shrink-0 transition-colors"
                    >
                      {t.sidebar.upgrade} →
                    </button>
                  </div>
                )}

                {/* Results */}
                <div className="flex-1 overflow-y-auto">
                  <div className="px-3 sm:px-4 py-3 space-y-2 pb-2">

                    {/* Aha banner — activation signal */}
                    <AnimatePresence>
                      {showAhaBanner && (
                        <motion.div
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                          className="relative w-full min-w-0 bg-gradient-to-r from-emerald-50 to-emerald-50/60 border border-emerald-200/70 rounded-2xl px-5 py-4 overflow-hidden"
                        >
                          {/* Dismiss */}
                          <button
                            type="button"
                            onClick={() => setShowAhaBanner(false)}
                            className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center text-emerald-400 hover:text-emerald-700 transition-colors rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>

                          {/* Top row: signals */}
                          <div className="flex items-center gap-3 mb-3">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              {t.feedback.effectSignal}
                            </span>
                            <span className="w-px h-3 bg-emerald-200" />
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600/80">
                              <Zap className="w-3 h-3 shrink-0" />
                              {t.feedback.timeSignal}
                            </span>
                          </div>

                          {/* Headline + options */}
                          <div className="flex flex-col gap-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <Wand2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <p className="text-sm font-semibold text-emerald-900">
                                {t.feedback.headline}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {([t.feedback.option2, t.feedback.option3] as string[]).map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => { setShowAhaBanner(false); setShowResults(false); }}
                                  className="text-xs font-semibold text-emerald-700 bg-white border border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50 rounded-full px-3 py-1 transition-all"
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {grouped.map(({ language, byType }) => (
                      <div key={language}>
                        {isBoth && (
                          <div className="flex items-center gap-3 mb-5">
                            <div className="flex items-center gap-2">
                              <span className="text-base">
                                {language === "danish" ? "🇩🇰" : "🇬🇧"}
                              </span>
                              <h2 className="text-base font-bold">
                                {language === "danish" ? t.home.languageDanish : t.home.languageEnglish}
                              </h2>
                            </div>
                            <div className="flex-1 h-px bg-border/60" />
                          </div>
                        )}

                        <div className="space-y-6">
                          {byType.map(({ type, label, items }) => (
                            <div key={type}>
                              {byType.length > 1 && (
                                <div className="flex items-center gap-2 mb-3">
                                  <h3 className="text-sm font-semibold text-muted-foreground">
                                    {label}
                                  </h3>
                                  {items.length > 1 && (
                                    <span className="text-xs text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                                      {items.length} {t.home.variationsLabel}
                                    </span>
                                  )}
                                  <div className="flex-1 h-px bg-border/40" />
                                </div>
                              )}
                              <div className="grid grid-cols-1 gap-4">
                                {items.map((item, i) => (
                                  <div
                                    key={`${language}-${item.type}-${item.index}`}
                                    className={
                                      item.type === "content_pack" ||
                                      item.type === "linkedin_angles"
                                        ? "col-span-full"
                                        : undefined
                                    }
                                  >
                                    <ResultCard
                                      item={item}
                                      delay={i}
                                      showLanguage={false}
                                      onAdjust={(percent) => handleAdjust(item, percent)}
                                      isAdjusting={adjustingKey === `${item.language}-${item.type}-${item.index}`}
                                      onDanishify={danishMarketActive && item.language === "danish" ? (currentContent) => handleDanishify(item, currentContent) : undefined}
                                      isDanishifying={danishifyingKey === `${item.language}-${item.type}-${item.index}`}
                                      canUndo={!!undoMap[`${item.language}-${item.type}-${item.index}`]}
                                      onUndo={() => handleUndo(item)}
                                      postTypeScores={postTypeScores}
                                      onUpgrade={() => setSidebarBillingOpen(true)}
                                      onHookSelect={lastGenerationId ? handleHookSelect : undefined}
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {/* Next step panel */}
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.3, ease: [0.23, 1, 0.32, 1] }}
                      className="border border-border/50 rounded-2xl bg-card overflow-hidden"
                    >
                      <div className="px-4 pt-4 pb-4">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-1.5">
                              {t.nextStep.systemLabel}
                            </p>
                            <p className="text-sm font-bold text-foreground">{t.nextStep.headline}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{t.nextStep.microcopy}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {/* Option 1: New version */}
                          <button
                            type="button"
                            disabled={generateMutation.isPending}
                            onClick={() => {
                              if (lastInputText && lastOutputs.length > 0) {
                                handleGenerate({ inputText: lastInputText, language: lastLanguage, ctaPreset: lastCtaPreset, outputs: lastOutputs, preferredPostType: lastPreferredPostType, channel: lastChannel });
                              }
                            }}
                            className="group flex flex-col items-start gap-2 p-4 rounded-xl border border-border/60 bg-background hover:border-primary/40 hover:bg-primary/[0.03] transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                              <Repeat2 className="w-4 h-4 text-primary" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{t.nextStep.option1}</p>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-primary/60 group-hover:translate-x-0.5 transition-all mt-auto" />
                          </button>

                          {/* Option 2: New post same direction */}
                          <button
                            type="button"
                            onClick={() => {
                              if (activeProjectId) {
                                try {
                                  const key = `ce-form-${activeProjectId}`;
                                  const existing = JSON.parse(localStorage.getItem(key) ?? "{}");
                                  localStorage.setItem(key, JSON.stringify({ ...existing, inputText: "", skipDemoFill: true }));
                                } catch {}
                              }
                              setResults([]);
                              setShowResults(false);
                              setShowAhaBanner(false);
                              setFormReuseKey((k) => k + 1);
                            }}
                            className="group flex flex-col items-start gap-2 p-4 rounded-xl border border-border/60 bg-background hover:border-primary/40 hover:bg-primary/[0.03] transition-all text-left"
                          >
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                              <RefreshCw className="w-4 h-4 text-emerald-600" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{t.nextStep.option2}</p>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-primary/60 group-hover:translate-x-0.5 transition-all mt-auto" />
                          </button>

                          {/* Option 3: More formats */}
                          <button
                            type="button"
                            onClick={() => { setResults([]); setShowResults(false); setShowAhaBanner(false); }}
                            className="group flex flex-col items-start gap-2 p-4 rounded-xl border border-border/60 bg-background hover:border-primary/40 hover:bg-primary/[0.03] transition-all text-left"
                          >
                            <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center">
                              <LayoutGrid className="w-4 h-4 text-violet-600" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{t.nextStep.option3}</p>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-primary/60 group-hover:translate-x-0.5 transition-all mt-auto" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </>
        )}
      </main>

      </div>{/* end max-w-[1440px] wrapper */}

      {/* Upgrade dialog */}
      {upgradeOpen && (
        <Suspense fallback={null}>
          <UpgradeDialog
            mode={upgradeMode}
            generationsUsed={user?.generationsUsed ?? 0}
            promoCode={user?.promoCode}
            promoDiscount={user?.promoDiscount ?? 0}
            promoUnlocked={user?.promoUnlocked ?? false}
            bonusGenerations={user?.bonusGenerations ?? 0}
            onClose={() => setUpgradeOpen(false)}
            onPromoSuccess={async (_discount, unlocked) => {
              await refreshUsage();
              if (unlocked) setUpgradeOpen(false);
            }}
          />
        </Suspense>
      )}

      {/* Onboarding */}
      <OnboardingModal open={onboarding.show} onClose={handleOnboardingClose} />

      {/* Role chooser */}
      <ProjectChooser
        open={showProjectChooser}
        onClose={() => {
          setProjectPrefills(null);
          setShowProjectChooser(false);
        }}
        onProjectPicked={(_project, prefills) => {
          setProjectPrefills(prefills.purpose ? prefills : null);
          setShowProjectChooser(false);
          setOpenNewProjectKey(k => k + 1);
        }}
        onCreateBlank={() => {
          setProjectPrefills(null);
          setShowProjectChooser(false);
          setOpenNewProjectKey(k => k + 1);
        }}
      />
    </div>
    </div>
  );
}
