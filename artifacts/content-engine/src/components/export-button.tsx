import { useState } from "react";
import { Download, FileText, FileDown, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { GeneratedContentItem } from "@workspace/api-client-react";
import { downloadTxt, downloadDocx } from "@/utils/export-content";

interface ExportButtonProps {
  items: GeneratedContentItem[];
  projectName: string;
  language: string;
}

export function ExportButton({ items, projectName, language }: ExportButtonProps) {
  const [done, setDone] = useState<"txt" | "docx" | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const flash = (fmt: "txt" | "docx") => {
    setDone(fmt);
    setTimeout(() => setDone(null), 2200);
  };

  const handleTxt = () => {
    downloadTxt(items, projectName, language);
    flash("txt");
  };

  const handleDocx = async () => {
    setIsExporting(true);
    try {
      await downloadDocx(items, projectName, language);
      flash("docx");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 gap-1.5 text-sm h-9 rounded-xl font-semibold border-2 hover:shadow-sm transition-all"
          disabled={isExporting}
        >
          {done ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          {done ? "Downloaded!" : "Export"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5">
        <DropdownMenuItem
          onClick={handleTxt}
          className="gap-3 cursor-pointer rounded-lg px-3 py-2.5"
        >
          <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
          <div>
            <p className="text-sm font-medium">Download .txt</p>
            <p className="text-[10px] text-muted-foreground">Plain text, any editor</p>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleDocx}
          disabled={isExporting}
          className="gap-3 cursor-pointer rounded-lg px-3 py-2.5"
        >
          <FileDown className="w-4 h-4 text-muted-foreground shrink-0" />
          <div>
            <p className="text-sm font-medium">Download .docx</p>
            <p className="text-[10px] text-muted-foreground">Word / Google Docs</p>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
