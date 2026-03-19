import { useState } from "react";
import { GeneratedContentItem } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  Copy,
  CheckCircle2,
  Linkedin,
  Twitter,
  Instagram,
  Presentation,
  Facebook,
} from "lucide-react";
import { motion } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TYPE_CONFIG = {
  linkedin_post: {
    label: "LinkedIn",
    icon: Linkedin,
    color: "text-[#0A66C2]",
    bg: "bg-[#0A66C2]/10",
  },
  x_post: {
    label: "X Post",
    icon: Twitter,
    color: "text-foreground",
    bg: "bg-foreground/8",
  },
  instagram_caption: {
    label: "Instagram",
    icon: Instagram,
    color: "text-[#E1306C]",
    bg: "bg-[#E1306C]/10",
  },
  facebook_post: {
    label: "Facebook",
    icon: Facebook,
    color: "text-[#1877F2]",
    bg: "bg-[#1877F2]/10",
  },
  presentation_outline: {
    label: "Presentation",
    icon: Presentation,
    color: "text-violet-600",
    bg: "bg-violet-50",
  },
};

interface ResultCardProps {
  item: GeneratedContentItem;
  delay?: number;
  showLanguage?: boolean;
}

export function ResultCard({ item, delay = 0, showLanguage = false }: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const config =
    TYPE_CONFIG[item.type as keyof typeof TYPE_CONFIG] || TYPE_CONFIG.linkedin_post;
  const Icon = config.icon;

  const handleCopy = () => {
    navigator.clipboard.writeText(item.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: delay * 0.07, ease: [0.23, 1, 0.32, 1] }}
      className="group bg-card rounded-xl border border-border/50 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
    >
      {/* Card header */}
      <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between gap-3 bg-muted/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
              config.bg
            )}
          >
            <Icon className={cn("w-3.5 h-3.5", config.color)} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">
                {config.label}
              </span>
              {item.index > 1 && (
                <span className="text-[10px] text-muted-foreground bg-muted rounded px-1.5 py-0.5 font-medium">
                  Variation {item.index}
                </span>
              )}
              {showLanguage && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  {item.language === "danish" ? "🇩🇰 DK" : "🇬🇧 EN"}
                </span>
              )}
            </div>
          </div>
        </div>

        <Button
          variant={copied ? "default" : "ghost"}
          size="sm"
          onClick={handleCopy}
          className={cn(
            "h-7 gap-1.5 shrink-0 transition-all",
            copied
              ? "bg-green-600 text-white hover:bg-green-700"
              : "opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted-foreground"
          )}
        >
          {copied ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span className="text-xs">{copied ? "Copied!" : "Copy"}</span>
        </Button>
      </div>

      {/* Content */}
      <div className="p-4 flex-1">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
          {item.content}
        </p>
      </div>
    </motion.div>
  );
}
