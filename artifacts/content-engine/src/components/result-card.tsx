import { useState } from "react";
import { GeneratedContentItem } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Copy, CheckCircle2, Linkedin, Twitter, Instagram, Presentation, Facebook } from "lucide-react";
import { motion } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TYPE_CONFIG = {
  linkedin_post: { label: "LinkedIn", icon: Linkedin, color: "text-[#0A66C2]", bg: "bg-[#0A66C2]/10" },
  x_post: { label: "X (Twitter)", icon: Twitter, color: "text-foreground", bg: "bg-foreground/5" },
  instagram_caption: { label: "Instagram", icon: Instagram, color: "text-[#E1306C]", bg: "bg-[#E1306C]/10" },
  facebook_post: { label: "Facebook", icon: Facebook, color: "text-[#1877F2]", bg: "bg-[#1877F2]/10" },
  presentation_outline: { label: "Presentation", icon: Presentation, color: "text-primary", bg: "bg-primary/10" },
};

interface ResultCardProps {
  item: GeneratedContentItem;
  delay?: number;
}

export function ResultCard({ item, delay = 0 }: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  
  const config = TYPE_CONFIG[item.type as keyof typeof TYPE_CONFIG] || TYPE_CONFIG.linkedin_post;
  const Icon = config.icon;

  const handleCopy = () => {
    navigator.clipboard.writeText(item.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: delay * 0.1, ease: [0.23, 1, 0.32, 1] }}
      className="group bg-card rounded-2xl border border-border/50 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden flex flex-col"
    >
      <div className="px-5 py-3 border-b border-border/40 bg-muted/20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", config.bg, config.color)}>
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground/90">{config.label}</h3>
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">Variation {item.index}</p>
          </div>
        </div>
        
        <Button 
          variant={copied ? "default" : "outline"}
          size="sm" 
          onClick={handleCopy}
          className={cn(
            "h-8 gap-1.5 transition-all duration-300",
            copied 
              ? "bg-green-600 text-white hover:bg-green-700 border-transparent shadow-sm" 
              : "bg-card text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 focus:opacity-100"
          )}
        >
          {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span className="text-xs">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </div>
      
      <div className="p-5 flex-1 bg-background relative">
        <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80 font-sans">
          {item.content}
        </div>
        
        {/* Subtle bottom gradient to suggest depth */}
        <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-background to-transparent pointer-events-none opacity-50" />
      </div>
    </motion.div>
  );
}
