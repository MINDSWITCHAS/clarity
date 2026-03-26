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
  truncated: boolean;
}

export function useProjectFiles(projectId: number) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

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
        return { success: true, draftText: data.draftText ?? null, truncated: !!data.truncated };
      }
      return { success: false, draftText: null, truncated: false };
    } catch { return { success: false, draftText: null, truncated: false }; }
    finally { setIsUploading(false); }
  }, [projectId, load]);

  const remove = useCallback(async (fileId: number) => {
    await fetch(`/api/projects/${projectId}/files/${fileId}`, {
      method: "DELETE",
    });
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
  }, [projectId]);

  return { files, isLoading, isUploading, upload, remove };
}
