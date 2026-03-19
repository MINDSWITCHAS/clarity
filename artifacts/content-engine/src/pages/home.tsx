import { useState } from "react";
import { useGenerateContent, GeneratedContentItem, ContentOutputRequest, GenerateContentBodyLanguage } from "@workspace/api-client-react";
import { Sidebar } from "@/components/sidebar";
import { GeneratorForm } from "@/components/generator-form";
import { ResultCard } from "@/components/result-card";
import { useListProjects } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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
          <div className="flex-1 flex items-center justify-center text-center p-12">
            <div className="max-w-sm space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                <Sparkles className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-bold text-foreground">Select a project</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Choose a brand from the sidebar to start generating content, or create a new one with the + button.
              </p>
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {!showResults ? (
              <motion.div
                key="form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                className="flex-1 overflow-hidden"
              >
                <GeneratorForm
                  project={activeProject}
                  onGenerate={handleGenerate}
                  isGenerating={generateMutation.isPending}
                />
              </motion.div>
            ) : (
              <motion.div
                key="results"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                className="flex-1 flex flex-col overflow-hidden"
              >
                <div className="px-8 py-5 border-b border-border/40 bg-card/50 flex items-center justify-between sticky top-0 z-10">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setShowResults(false)}
                      className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back to Editor
                    </button>
                    <span className="text-border">|</span>
                    <span className="text-sm font-semibold text-foreground">{results.length} outputs generated</span>
                  </div>
                  <button
                    onClick={() => {
                      setResults([]);
                      setShowResults(false);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground border border-border/60 rounded-lg px-3 py-1.5 transition-colors hover:bg-muted"
                  >
                    Generate Again
                  </button>
                </div>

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
