import { useState } from "react";
import { Project, ContentOutputType, GenerateContentBodyLanguage, ContentOutputRequest } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sparkles, Linkedin, Twitter, Instagram, Presentation, Facebook, Check } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from "framer-motion";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const OUTPUT_TYPES = [
  { id: "linkedin_post", label: "LinkedIn Post", icon: Linkedin },
  { id: "x_post", label: "X (Twitter) Post", icon: Twitter },
  { id: "instagram_caption", label: "Instagram Caption", icon: Instagram },
  { id: "facebook_post", label: "Facebook Post", icon: Facebook },
  { id: "presentation_outline", label: "Presentation", icon: Presentation },
] as const;

interface GeneratorFormProps {
  project: Project;
  onGenerate: (data: { inputText: string, language: GenerateContentBodyLanguage, outputs: ContentOutputRequest[] }) => void;
  isGenerating: boolean;
}

export function GeneratorForm({ project, onGenerate, isGenerating }: GeneratorFormProps) {
  const [inputText, setInputText] = useState("");
  const [language, setLanguage] = useState<GenerateContentBodyLanguage>("english");
  
  // State for which outputs are selected and their counts
  const [selectedOutputs, setSelectedOutputs] = useState<Record<string, number>>({
    linkedin_post: 1
  });

  const handleToggleOutput = (typeId: string) => {
    setSelectedOutputs(prev => {
      const next = { ...prev };
      if (next[typeId]) {
        delete next[typeId];
      } else {
        next[typeId] = 1;
      }
      return next;
    });
  };

  const handleUpdateCount = (typeId: string, count: number) => {
    if (count < 1 || count > 10) return;
    setSelectedOutputs(prev => ({
      ...prev,
      [typeId]: count
    }));
  };

  const handleSubmit = () => {
    if (!inputText.trim()) return;
    
    const outputsPayload: ContentOutputRequest[] = Object.entries(selectedOutputs).map(([type, count]) => ({
      type: type as ContentOutputType,
      count
    }));

    if (outputsPayload.length === 0) return;

    onGenerate({
      inputText,
      language,
      outputs: outputsPayload
    });
  };

  const isReady = inputText.trim().length > 10 && Object.keys(selectedOutputs).length > 0;

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="px-8 py-6 border-b border-border/40 bg-card/50 backdrop-blur-sm sticky top-0 z-10 flex flex-col gap-1">
        <h2 className="text-2xl font-display font-bold text-foreground flex items-center gap-2">
          {project.name}
          <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] uppercase font-bold tracking-widest border border-primary/20">Active</span>
        </h2>
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <span className="font-medium text-foreground/70">Tone:</span> {project.toneOfVoice} 
          <span className="text-border">•</span> 
          <span className="font-medium text-foreground/70">Audience:</span> {project.audience}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-8 space-y-8">
        
        {/* Input Text Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-bold uppercase tracking-widest text-foreground/80">Source Material</Label>
            <span className="text-xs text-muted-foreground">{inputText.length} chars</span>
          </div>
          <Textarea 
            placeholder="Paste your raw thoughts, transcript, or article here to use as the base for content generation..."
            className="min-h-[240px] text-base leading-relaxed p-5 bg-card border-border/60 shadow-sm focus-visible:ring-primary/20 focus-visible:border-primary/30 rounded-xl resize-y"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
        </section>

        {/* Language Selection */}
        <section className="space-y-3">
          <Label className="text-sm font-bold uppercase tracking-widest text-foreground/80">Language</Label>
          <div className="flex gap-3">
            {[
              { id: "english", label: "English" },
              { id: "danish", label: "Danish" },
              { id: "both", label: "Both" }
            ].map(lang => (
              <button
                key={lang.id}
                onClick={() => setLanguage(lang.id as GenerateContentBodyLanguage)}
                className={cn(
                  "px-5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 border",
                  language === lang.id 
                    ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/20" 
                    : "bg-card text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground"
                )}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </section>

        {/* Outputs Configuration */}
        <section className="space-y-4 pb-12">
          <Label className="text-sm font-bold uppercase tracking-widest text-foreground/80 flex items-center justify-between">
            <span>Outputs to Generate</span>
            <span className="text-xs font-normal normal-case text-muted-foreground bg-muted px-2 py-1 rounded-md">
              {Object.keys(selectedOutputs).length} selected
            </span>
          </Label>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {OUTPUT_TYPES.map((type) => {
              const isSelected = !!selectedOutputs[type.id];
              const Icon = type.icon;
              
              return (
                <div 
                  key={type.id}
                  className={cn(
                    "relative overflow-hidden rounded-xl border transition-all duration-300",
                    isSelected 
                      ? "border-primary/40 bg-primary/[0.02] shadow-sm" 
                      : "border-border/60 bg-card hover:border-border hover:bg-muted/50"
                  )}
                >
                  <button
                    className="w-full flex items-center gap-3 p-4 text-left"
                    onClick={() => handleToggleOutput(type.id)}
                  >
                    <div className={cn(
                      "w-5 h-5 rounded flex items-center justify-center border transition-colors",
                      isSelected ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground/30"
                    )}>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <Icon className={cn("w-5 h-5", isSelected ? "text-primary" : "text-muted-foreground")} />
                    <span className={cn("font-medium", isSelected ? "text-foreground" : "text-muted-foreground")}>
                      {type.label}
                    </span>
                  </button>

                  <AnimatePresence>
                    {isSelected && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="px-4 pb-4 pt-1 flex items-center justify-between border-t border-primary/10 mx-4 mt-1"
                      >
                        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Variations</span>
                        <div className="flex items-center gap-2 bg-background border rounded-lg p-1 shadow-sm">
                          <button 
                            className="w-7 h-7 flex items-center justify-center rounded hover:bg-muted text-muted-foreground disabled:opacity-30 transition-colors"
                            onClick={() => handleUpdateCount(type.id, selectedOutputs[type.id] - 1)}
                            disabled={selectedOutputs[type.id] <= 1}
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-semibold text-sm">{selectedOutputs[type.id]}</span>
                          <button 
                            className="w-7 h-7 flex items-center justify-center rounded hover:bg-muted text-muted-foreground disabled:opacity-30 transition-colors"
                            onClick={() => handleUpdateCount(type.id, selectedOutputs[type.id] + 1)}
                            disabled={selectedOutputs[type.id] >= 10}
                          >
                            +
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

      </div>

      {/* Floating Action Bar */}
      <div className="p-6 border-t border-border/40 bg-card/80 backdrop-blur-md sticky bottom-0 z-20 flex justify-end">
        <Button 
          size="lg" 
          disabled={!isReady || isGenerating}
          onClick={handleSubmit}
          className={cn(
            "rounded-xl px-8 h-14 font-semibold text-base transition-all duration-300 relative overflow-hidden group",
            isReady && !isGenerating 
              ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5" 
              : "opacity-50"
          )}
        >
          {isGenerating ? (
            <span className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 animate-pulse" />
              Generating Magic...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
              Generate Content
            </span>
          )}
        </Button>
      </div>
    </div>
  );
}
