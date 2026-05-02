import { Router, type IRouter } from "express";
import { db, featurePrioritiesTable } from "@workspace/db";
import { eq, and, desc, isNull } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.post("/feature-priorities", requireAuth, async (req, res) => {
  try {
    const { priority1, priority2, priority3, rankings, customText, triggeredFrom } = req.body as {
      priority1?: string;
      priority2?: string;
      priority3?: string;
      rankings?: Record<string, string>;
      customText?: string;
      triggeredFrom?: string;
    };

    const VALID_CHANNELS = ["x", "facebook", "vip", "newsletter"];
    if (triggeredFrom && !VALID_CHANNELS.includes(triggeredFrom)) {
      res.status(400).json({ error: "Invalid channel" });
      return;
    }

    const VALID_FEATURE_KEYS = ["linkedin_profile", "multi_channel", "icon_image"];
    let sanitizedRankings: Record<string, number> | null = null;
    if (rankings && typeof rankings === "object") {
      sanitizedRankings = {};
      for (const [key, val] of Object.entries(rankings)) {
        const numVal = typeof val === "number" ? val : typeof val === "string" ? Number(val) : NaN;
        if (
          typeof key === "string" &&
          VALID_FEATURE_KEYS.includes(key) &&
          Number.isInteger(numVal) &&
          numVal >= 1 &&
          numVal <= 3
        ) {
          sanitizedRankings[key] = numVal;
        }
      }
      if (Object.keys(sanitizedRankings).length === 0) sanitizedRankings = null;
    }

    const channel = triggeredFrom ?? null;

    const data = {
      priority1Feature: priority1 ?? null,
      priority2Feature: priority2 ?? null,
      priority3Feature: priority3 ?? null,
      rankings: sanitizedRankings,
      customFeatureText: customText || null,
      triggeredFrom: channel,
    };

    const channelCondition = channel
      ? eq(featurePrioritiesTable.triggeredFrom, channel)
      : isNull(featurePrioritiesTable.triggeredFrom);

    const existing = await db
      .select({ id: featurePrioritiesTable.id })
      .from(featurePrioritiesTable)
      .where(and(eq(featurePrioritiesTable.userId, req.user!.id), channelCondition))
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({ error: "Feedback already submitted for this channel" });
      return;
    }

    await db.insert(featurePrioritiesTable).values({
      userId: req.user!.id,
      ...data,
    });

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[feature-priorities] POST error:", err);
    res.status(500).json({ error: "Failed to save priorities" });
  }
});

router.get("/feature-priorities/mine", requireAuth, async (req, res) => {
  try {
    const channel = req.query.channel as string | undefined;

    const channelCondition = channel
      ? eq(featurePrioritiesTable.triggeredFrom, channel)
      : isNull(featurePrioritiesTable.triggeredFrom);

    const [row] = await db
      .select()
      .from(featurePrioritiesTable)
      .where(and(eq(featurePrioritiesTable.userId, req.user!.id), channelCondition))
      .limit(1);

    if (!row) {
      res.json({ submitted: false, data: null });
      return;
    }

    res.json({
      submitted: true,
      data: {
        priority1: row.priority1Feature,
        priority2: row.priority2Feature,
        priority3: row.priority3Feature,
        rankings: row.rankings ?? null,
        customText: row.customFeatureText,
      },
    });
  } catch (err) {
    console.error("[feature-priorities] GET mine error:", err);
    res.status(500).json({ error: "Failed to fetch priorities" });
  }
});

router.get("/feature-priorities/summary", requireAuth, async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(featurePrioritiesTable)
      .orderBy(desc(featurePrioritiesTable.createdAt));

    const rank1Count: Record<string, number> = {};
    const totalCount: Record<string, number> = {};
    let withCustomText = 0;

    for (const row of rows) {
      if (row.customFeatureText) withCustomText++;
      const features = [row.priority1Feature, row.priority2Feature, row.priority3Feature];
      features.forEach((f, i) => {
        if (!f) return;
        totalCount[f] = (totalCount[f] ?? 0) + 1;
        if (i === 0) rank1Count[f] = (rank1Count[f] ?? 0) + 1;
      });
    }

    res.json({ totalSubmissions: rows.length, rank1Count, totalCount, withCustomText });
  } catch (err) {
    console.error("[feature-priorities] GET summary error:", err);
    res.status(500).json({ error: "Failed to fetch summary" });
  }
});

export default router;
