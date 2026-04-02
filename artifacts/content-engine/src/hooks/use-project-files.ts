import { useState, useEffect, useCallback } from "react";

export interface ProjectFile {
  id: number;
  filename: string;
  mimeType: string;
  hasText: boolean;
  createdAt: string;
}

export interface UploadResult {
  success: boolean;
  draftText: string | null;
  extractedText: string | null;
  truncated: boolean;
}

export interface RedraftResult {
  success: boolean;
  draftText: string | null;
  imageOnly?: boolean;
}

export function useProjectFiles(projectId: number) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isRedrafting, setIsRedrafting] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/files`);
      if (res.ok) setFiles(await res.json());
    } catch {}
    finally { setIsLoading(false); }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  const upload = useCallback(async (file: File, language: "danish" | "english" = "danish"): Promise<UploadResult> => {
    setIsUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", language);
      const res = await fetch(`/api/projects/${projectId}/files`, {
        method: "POST",
        body: form,
      });
      if (res.ok) {
        const data = await res.json();
        await load();
        return { success: true, draftText: data.draftText ?? null, extractedText: data.extractedText ?? null, truncated: !!data.truncated };
      }
      return { success: false, draftText: null, extractedText: null, truncated: false };
    } catch { return { success: false, draftText: null, extractedText: null, truncated: false }; }
    finally { setIsUploading(false); }
  }, [projectId, load]);

  const redraft = useCallback(async (language: "danish" | "english"): Promise<RedraftResult> => {
    setIsRedrafting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/files/redraft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ language }),
      });
      if (res.ok) {
        const data = await res.json() as { draftText: string | null; imageOnly?: boolean };
        return { success: true, draftText: data.draftText ?? null, imageOnly: !!data.imageOnly };
      }
      return { success: false, draftText: null };
    } catch { return { success: false, draftText: null }; }
    finally { setIsRedrafting(false); }
  }, [projectId]);

  const remove = useCallback(async (fileId: number) => {
    await fetch(`/api/projects/${projectId}/files/${fileId}`, {
      method: "DELETE",
    });
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
  }, [projectId]);

  return { files, isLoading, isUploading, isRedrafting, upload, redraft, remove };
}
