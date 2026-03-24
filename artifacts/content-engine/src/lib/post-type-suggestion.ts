export type PostTypeSuggestion = {
  type: string;
  reason: "overperformer" | "underused" | "variation";
};

export const SUGGESTION_POST_TYPES = [
  "Personal",
  "Professional insight",
  "Sales",
  "Case",
  "Opinion",
  "Educational",
  "Behind the scenes",
] as const;

export function computeSuggestion(
  gens: Array<{ postType?: string | null; performanceSignal?: string | null }>
): PostTypeSuggestion | null {
  if (gens.length < 3) return null;

  const stats: Record<string, { count: number; overperformer: number; underperformer: number }> = {};

  for (const gen of gens) {
    const pt = gen.postType ?? "Professional insight";
    const perf = gen.performanceSignal ?? null;
    if (!stats[pt]) stats[pt] = { count: 0, overperformer: 0, underperformer: 0 };
    stats[pt].count++;
    if (perf === "overperformer") stats[pt].overperformer++;
    if (perf === "underperformer") stats[pt].underperformer++;
  }

  const total = gens.length;

  // 1. Find a type that consistently overperforms → suggest it
  const bestPerformer = Object.entries(stats)
    .filter(([, s]) => s.overperformer >= 2)
    .sort((a, b) => b[1].overperformer / b[1].count - a[1].overperformer / a[1].count)[0];

  if (bestPerformer && bestPerformer[1].overperformer / bestPerformer[1].count >= 0.5) {
    return { type: bestPerformer[0], reason: "overperformer" };
  }

  // 2. Dominant type (>60%) → suggest variation
  const dominated = Object.entries(stats).find(([, s]) => s.count / total > 0.6);
  if (dominated) {
    const unusedTypes = SUGGESTION_POST_TYPES.filter((t) => !stats[t]);
    if (unusedTypes.length > 0) return { type: unusedTypes[0], reason: "variation" };

    const leastUsed = Object.entries(stats)
      .filter(([t]) => t !== dominated[0])
      .sort((a, b) => a[1].count - b[1].count)[0];
    if (leastUsed) return { type: leastUsed[0], reason: "variation" };
  }

  // 3. A type never tried → suggest it
  const neverUsed = SUGGESTION_POST_TYPES.find((t) => !stats[t]);
  if (neverUsed) return { type: neverUsed, reason: "underused" };

  // 4. Least recently used (oldest = largest index in array)
  const lastIndex: Record<string, number> = {};
  gens.forEach((gen, i) => {
    const pt = gen.postType ?? "Professional insight";
    if (lastIndex[pt] === undefined) lastIndex[pt] = i;
  });
  const oldestEntry = Object.entries(lastIndex).sort((a, b) => b[1] - a[1])[0];
  if (oldestEntry && oldestEntry[1] > 3) {
    return { type: oldestEntry[0], reason: "underused" };
  }

  return null;
}

export function getInsightText(
  stats: Record<string, { count: number; overperformer: number; underperformer: number }>,
  total: number,
  labels: Record<string, string>
): string[] {
  const insights: string[] = [];

  for (const [type, s] of Object.entries(stats)) {
    const label = labels[type] ?? type;
    if (s.count >= 2 && s.overperformer / s.count >= 0.5) {
      insights.push(`${label} tends to perform well in your history.`);
    }
    if (s.count >= 2 && s.underperformer / s.count >= 0.5) {
      insights.push(`${label} often underperforms — consider mixing in other types.`);
    }
  }

  const dominantType = Object.entries(stats).find(([, s]) => s.count / total > 0.7);
  if (dominantType) {
    const label = labels[dominantType[0]] ?? dominantType[0];
    insights.push(`Most of your content is ${label}. Varying types often improves reach.`);
  }

  return insights.slice(0, 3);
}
