import { useState } from "react";
import {
  useGenerateContent,
  GeneratedContentItem,
  ContentOutputRequest,
  GenerateContentBodyLanguage,
} from "@workspace/api-client-react";
import { Sidebar } from "@/components/sidebar";
import { GeneratorForm } from "@/components/generator-form";
import { ResultCard } from "@/components/result-card";
import { useListProjects } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, RefreshCw, Sparkles, FolderKanban } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";

export default function Home() {
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);
  const [results, setResults] = useState<GeneratedContentItem[]>([]);
  const [showResults, setShowResults] = useState(false);
  const { toast } = useToast();

  const { data: projects } = useListProjects();
  const activeProject = projects?.find((p) => p.id === activeProjectId) ?? null;

  const generateMutation = useGenerateContent();

  const handleSelectProject = (id: number) => {
    setActiveProjectId(id === 0 ? null : id);
    setResults([]);
    setShowResults(false);
  };

  const handleGenerate = async (data: {
    inputText: string;
    language: GenerateContentBodyLanguage;
    outputs: ContentOutputRequest[];
  }) => {
    if (!activeProjectId) return;
    try {
      const response = await generateMutation.mutateAsync({
        data: {
          projectId: activeProjectId,
          inputText: data.inputText,
          language: data.language,
          outputs: data.outputs,
        },
      });
      setResults(response.items);
      setShowResults(true);
    } catch {
      toast({
        title: "Generation failed",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        activeProjectId={activeProjectId}
        onSelectProject={handleSelectProject}
      />

      <main className="flex-1 overflow-hidden flex flex-col">
        {!activeProject ? (
          /* Empty state — no project selected */
          <div className="flex-1 flex items-center justify-center p-12">
            <div className="max-w-md text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto">
                <Sparkles className="w-7 h-7 text-muted-foreground" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-foreground">Welcome to Content Engine</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Select a brand project from the sidebar to start generating content — or create your first one with the <strong>+ New Project</strong> button.
                </p>
              </div>
              {/* How it works */}
              <div className="text-left bg-card border border-border/60 rounded-xl p-5 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">How it works</p>
                {[
                  "Select a brand project",
                  "Paste source text or transcript",
                  "Choose language and output types",
                  "Click Generate Content",
                  "Copy your results",
                ].map((step, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-muted text-muted-foreground text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="text-sm text-foreground/70">{step}</span>
                  </div>
                ))}
              </div>
              {projects?.length === 0 && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                  <FolderKanban className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>No projects yet — create one in the sidebar to get started.</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {!showResults ? (
              /* Generator form */
              <motion.div
                key="form"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                className="flex-1 overflow-hidden"
              >
                <GeneratorForm
                  project={activeProject}
                  onGenerate={handleGenerate}
                  isGenerating={generateMutation.isPending}
                />
              </motion.div>
            ) : (
              /* Results */
              <motion.div
                key="results"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                className="flex-1 flex flex-col overflow-hidden"
              >
                {/* Results header */}
                <div className="px-8 py-4 border-b border-border/50 bg-card/60 flex items-center justify-between gap-4 shrink-0">
                  <div className="flex items-center gap-4 min-w-0">
                    <button
                      onClick={() => setShowResults(false)}
                      className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back
                    </button>
                    <div className="w-px h-4 bg-border shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        Generated Content
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {results.length} {results.length === 1 ? "output" : "outputs"} for{" "}
                        <span className="font-medium">{activeProject.name}</span>
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setResults([]);
                      setShowResults(false);
                    }}
                    className="shrink-0 gap-2 text-sm"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Generate Again
                  </Button>
                </div>

                {/* Results grid */}
                <div className="flex-1 overflow-y-auto p-8">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-5xl mx-auto">
                    {results.map((item, i) => (
                      <ResultCard
                        key={`${item.type}-${item.index}`}
                        item={item}
                        delay={i}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}
