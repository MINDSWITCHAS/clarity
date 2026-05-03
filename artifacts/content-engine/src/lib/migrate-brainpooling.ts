import type { Project, UpdateProjectBody } from "@workspace/api-client-react";
import type { ToneOverrideMap } from "@workspace/market-intelligence";

const LS_KEY = (projectId: number) => `ce-brainpooling2-${projectId}`;
const MIGRATED_KEY = (projectId: number) => `ce-brainpool-migrated-${projectId}`;

type BrainpoolShape = {
  stil_chips?: string[];
  stil_custom?: string;
  undgaa_dette_chips?: string[];
  undgaa_dette_custom?: string;
};

function splitCustom(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function dedupeCaseInsensitive(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const k = v.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

export type MigrationPatch = Pick<UpdateProjectBody, "toneOverride">;

export function buildMigrationPatch(
  project: Pick<Project, "id" | "toneOverride">,
): MigrationPatch | null {
  if (typeof window === "undefined") return null;
  if (window.localStorage.getItem(MIGRATED_KEY(project.id))) return null;
  const raw = window.localStorage.getItem(LS_KEY(project.id));
  if (!raw) return null;

  let parsed: BrainpoolShape;
  try {
    parsed = JSON.parse(raw) as BrainpoolShape;
  } catch {
    return null;
  }

  const stilAll = dedupeCaseInsensitive([
    ...(parsed.stil_chips ?? []),
    ...splitCustom(parsed.stil_custom),
  ]);
  const undgaaAll = dedupeCaseInsensitive([
    ...(parsed.undgaa_dette_chips ?? []),
    ...splitCustom(parsed.undgaa_dette_custom),
  ]);

  if (stilAll.length === 0 && undgaaAll.length === 0) return null;

  const existing = (project.toneOverride ?? null) as ToneOverrideMap | null;
  const danish = existing?.danish ?? {};
  const mergedPrefer = dedupeCaseInsensitive([...(danish.prefer ?? []), ...stilAll]);
  const mergedAvoid = dedupeCaseInsensitive([...(danish.avoid ?? []), ...undgaaAll]);

  const nextDanish = {
    ...danish,
    ...(mergedPrefer.length > 0 ? { prefer: mergedPrefer } : {}),
    ...(mergedAvoid.length > 0 ? { avoid: mergedAvoid } : {}),
  };

  const nextToneOverride: ToneOverrideMap = {
    ...(existing ?? {}),
    danish: nextDanish,
  };

  return { toneOverride: nextToneOverride };
}

export function markMigrated(projectId: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MIGRATED_KEY(projectId), "1");
    window.localStorage.removeItem(LS_KEY(projectId));
  } catch {
    /* ignore */
  }
}
