import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, UnderlineType } from "docx";
import type { GeneratedContentItem } from "@workspace/api-client-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface BriefEntry { key: string; value: string }
interface PackSection { header: string; raw: string }
interface AngleEntry { header: string; text: string }

// ─── Parsers (mirror logic in result-card) ───────────────────────────────────

const BRIEF_SEPARATOR_RE = /\n?---\n+VISUAL BRIEF:\n/;
const HOOKS_BLOCK_RE = /^HOOKS:\n([\s\S]*?)\n---\n/;

function parseStandard(raw: string) {
  let hooks: string[] = [];
  let rest = raw;

  const hooksMatch = raw.match(HOOKS_BLOCK_RE);
  if (hooksMatch) {
    hooks = hooksMatch[1]
      .split("\n")
      .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
      .filter(Boolean);
    rest = raw.slice(hooksMatch[0].length).trim();
  }

  const parts = rest.split(BRIEF_SEPARATOR_RE);
  const text = parts[0].trim();
  const brief: BriefEntry[] = [];
  if (parts.length >= 2) {
    for (const line of parts.slice(1).join("").split("\n")) {
      const m = line.match(/^[•\-*]\s*(.+?):\s*(.+)$/);
      if (m && !m[2].trim().startsWith("[")) brief.push({ key: m[1].trim(), value: m[2].trim() });
    }
  }
  return { text, hooks, brief };
}

function parsePack(raw: string): PackSection[] {
  return raw
    .split(/\n\n---\n\n/)
    .map((c) => c.trim())
    .filter(Boolean)
    .map((chunk) => {
      const nl = chunk.indexOf("\n");
      if (nl === -1) return { header: chunk.replace(/:$/, "").trim(), raw: "" };
      return {
        header: chunk.slice(0, nl).replace(/:$/, "").trim(),
        raw: chunk.slice(nl + 1).trim(),
      };
    });
}

function parseBriefLines(raw: string): BriefEntry[] {
  const lines: BriefEntry[] = [];
  for (const line of raw.split("\n")) {
    const m = line.match(/^[•\-*]\s*(.+?):\s*(.+)$/);
    if (m && !m[2].trim().startsWith("[")) lines.push({ key: m[1].trim(), value: m[2].trim() });
  }
  return lines;
}

function parseAngles(raw: string) {
  const chunks = raw.split(/\n\n---\n\n|\n---\n/);
  const angles: AngleEntry[] = [];
  let shortVersion = "";
  let presentation: string[] = [];
  let brief: BriefEntry[] = [];

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const nl = trimmed.indexOf("\n");
    const header = (nl === -1 ? trimmed : trimmed.slice(0, nl)).replace(/:$/, "").trim();
    const content = nl === -1 ? "" : trimmed.slice(nl + 1).trim();

    if (/^ANGLE\s*\d+/i.test(header)) angles.push({ header, text: content });
    else if (/^SHORT VERSION/i.test(header)) shortVersion = content;
    else if (/^PRESENTATION/i.test(header))
      presentation = content.split("\n").map((l) => l.trim()).filter(Boolean);
    else if (/^VISUAL BRIEF/i.test(header)) brief = parseBriefLines(content);
  }
  return { angles, shortVersion, presentation, brief };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const TYPE_LABELS: Record<string, string> = {
  linkedin_post: "LinkedIn Post",
  x_post: "X Post",
  facebook_post: "Facebook Post",
  presentation_outline: "Presentation Outline",
  content_pack: "Content Pack",
  linkedin_angles: "LinkedIn Angles",
  newsletter_post: "Newsletter",
};

const ANGLE_DESCRIPTIONS = ["Insight-driven", "Contrarian", "Practical"];

export function makeFilename(projectName: string, ext: "txt" | "docx"): string {
  const date = new Date().toISOString().slice(0, 10);
  const clean = projectName.replace(/[<>:"/\\|?*]/g, "").trim();
  return `${clean} ${date}.${ext}`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function langLabel(lang: string) {
  if (lang === "danish") return "Danish 🇩🇰";
  if (lang === "english") return "English 🇬🇧";
  return lang;
}

// ─── TXT formatter ────────────────────────────────────────────────────────────

function briefToText(brief: BriefEntry[]): string {
  return brief.map((b) => `  ${b.key}: ${b.value}`).join("\n");
}

function formatItemTxt(item: GeneratedContentItem, varLabel: string): string {
  const label = TYPE_LABELS[item.type] ?? item.type;
  const heading = varLabel ? `${label} — ${varLabel}` : label;
  const divider = "─".repeat(50);
  const lines: string[] = [`\n${divider}`, heading, divider];

  if (item.type === "content_pack") {
    const sections = parsePack(item.content);
    for (const sec of sections) {
      const isVisual =
        sec.header === "VISUAL BRIEF" || sec.header === "VISUAL STYLE (for Canva)";
      lines.push("", `▸ ${sec.header}`);
      if (isVisual) {
        const bLines = parseBriefLines(sec.raw);
        if (bLines.length > 0) lines.push(briefToText(bLines));
      } else {
        lines.push(sec.raw);
      }
    }
  } else if (item.type === "linkedin_angles") {
    const { angles, shortVersion, presentation, brief } = parseAngles(item.content);
    for (let i = 0; i < angles.length; i++) {
      lines.push("", `▸ Angle ${i + 1}: ${ANGLE_DESCRIPTIONS[i] ?? ""}`, angles[i].text);
    }
    if (shortVersion) lines.push("", "▸ Short Version", shortVersion);
    if (presentation.length > 0) {
      lines.push("", "▸ Presentation");
      presentation.forEach((s, i) => lines.push(`  ${i + 1}. ${s}`));
    }
    if (brief.length > 0) lines.push("", "▸ Visual Brief", briefToText(brief));
  } else {
    const { text, hooks, brief } = parseStandard(item.content);
    if (hooks.length > 0) {
      lines.push("", "▸ Hook Options");
      hooks.forEach((h, i) => lines.push(`  ${i + 1}. ${h}`));
      lines.push("");
    }
    lines.push(text);
    if (brief.length > 0) lines.push("", "▸ Visual Brief", briefToText(brief));
  }

  return lines.join("\n");
}

export function buildTxtContent(
  items: GeneratedContentItem[],
  projectName: string,
  language: string
): string {
  const date = new Date().toLocaleDateString("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const langDisplay =
    language === "both"
      ? "Danish & English"
      : language === "danish"
        ? "Danish"
        : "English";

  const header = [
    "═".repeat(52),
    "  CLARITY EXPORT",
    `  Project: ${projectName}`,
    `  Date: ${date}  ·  Language: ${langDisplay}`,
    "═".repeat(52),
  ].join("\n");

  // Group by language
  const langs = language === "both" ? ["danish", "english"] : [language];
  const sections: string[] = [];

  for (const lang of langs) {
    const langItems = items.filter((i) => i.language === lang);
    if (langItems.length === 0) continue;
    if (language === "both") sections.push(`\n\n${"━".repeat(52)}\n  ${langLabel(lang).toUpperCase()}\n${"━".repeat(52)}`);

    // Group by type
    const types = [...new Set(langItems.map((i) => i.type))];
    for (const type of types) {
      const typeItems = langItems.filter((i) => i.type === type);
      for (let idx = 0; idx < typeItems.length; idx++) {
        const varLabel = typeItems.length > 1 ? `Variation ${idx + 1}` : "";
        sections.push(formatItemTxt(typeItems[idx], varLabel));
      }
    }
  }

  return [header, ...sections, "\n"].join("\n");
}

export function downloadTxt(
  items: GeneratedContentItem[],
  projectName: string,
  language: string
): void {
  const text = buildTxtContent(items, projectName, language);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  downloadBlob(blob, makeFilename(projectName, "txt"));
}

// ─── DOCX formatter ───────────────────────────────────────────────────────────

type HeadingLevelValue = (typeof HeadingLevel)[keyof typeof HeadingLevel];
function p(text: string, opts?: { heading?: HeadingLevelValue; bold?: boolean; color?: string; size?: number }): Paragraph {
  return new Paragraph({
    heading: opts?.heading,
    alignment: AlignmentType.LEFT,
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        color: opts?.color,
        size: opts?.size,
      }),
    ],
  });
}

function emptyLine(): Paragraph {
  return new Paragraph({ text: "" });
}

function subheading(text: string): Paragraph {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        bold: true,
        size: 22,
        color: "444444",
      }),
    ],
  });
}

function bullet(text: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    children: [new TextRun({ text })],
  });
}

function numberedItem(text: string, num: number): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text: `${num}. ${text}` })],
    indent: { left: 360 },
  });
}

function bodyText(text: string): Paragraph[] {
  // Split on double newlines for paragraphs, preserve single newlines
  const paras = text.split(/\n{2,}/);
  return paras.map((para) =>
    new Paragraph({
      children: [new TextRun({ text: para.trim() })],
      spacing: { after: 120 },
    })
  );
}

function buildItemDocx(item: GeneratedContentItem, varLabel: string): Paragraph[] {
  const label = TYPE_LABELS[item.type] ?? item.type;
  const heading = varLabel ? `${label} — ${varLabel}` : label;
  const paras: Paragraph[] = [
    emptyLine(),
    p(heading, { heading: HeadingLevel.HEADING_2 }),
  ];

  if (item.type === "content_pack") {
    const sections = parsePack(item.content);
    for (const sec of sections) {
      const isVisual =
        sec.header === "VISUAL BRIEF" || sec.header === "VISUAL STYLE (for Canva)";
      const displayLabel =
        sec.header === "CANVA CAROUSEL"
          ? "Canva Carousel"
          : sec.header === "CANVA POST TEXT"
            ? "Canva Post Text"
            : sec.header === "CANVA SHORT TEXT"
              ? "Canva Short Text"
              : sec.header;

      paras.push(emptyLine(), subheading(displayLabel));

      if (isVisual) {
        const bLines = parseBriefLines(sec.raw);
        for (const { key, value } of bLines) paras.push(bullet(`${key}: ${value}`));
      } else if (sec.header === "CANVA CAROUSEL" || sec.header === "PRESENTATION") {
        const lines = sec.raw.split("\n").map((l) => l.trim()).filter(Boolean);
        lines.forEach((line, i) => {
          const text = line.replace(/^Slide\s*\d+[:.]\s*/i, "").trim();
          if (text) paras.push(numberedItem(text, i + 1));
        });
      } else if (sec.header === "HOOKS") {
        const hooks = sec.raw
          .split("\n")
          .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
          .filter(Boolean);
        hooks.forEach((h) => paras.push(bullet(h)));
      } else {
        paras.push(...bodyText(sec.raw));
      }
    }
  } else if (item.type === "linkedin_angles") {
    const { angles, shortVersion, presentation, brief } = parseAngles(item.content);
    for (let i = 0; i < angles.length; i++) {
      paras.push(
        emptyLine(),
        subheading(`Angle ${i + 1}: ${ANGLE_DESCRIPTIONS[i] ?? ""}`),
        ...bodyText(angles[i].text)
      );
    }
    if (shortVersion) {
      paras.push(emptyLine(), subheading("Short Version"), ...bodyText(shortVersion));
    }
    if (presentation.length > 0) {
      paras.push(emptyLine(), subheading("Presentation"));
      presentation.forEach((s, i) => paras.push(numberedItem(s, i + 1)));
    }
    if (brief.length > 0) {
      paras.push(emptyLine(), subheading("Visual Brief"));
      for (const { key, value } of brief) paras.push(bullet(`${key}: ${value}`));
    }
  } else {
    const { text, hooks, brief } = parseStandard(item.content);
    if (hooks.length > 0) {
      paras.push(emptyLine(), subheading("Hook Options"));
      hooks.forEach((h) => paras.push(bullet(h)));
    }
    paras.push(emptyLine(), ...bodyText(text));
    if (brief.length > 0) {
      paras.push(emptyLine(), subheading("Visual Brief"));
      for (const { key, value } of brief) paras.push(bullet(`${key}: ${value}`));
    }
  }

  return paras;
}

export async function downloadDocx(
  items: GeneratedContentItem[],
  projectName: string,
  language: string
): Promise<void> {
  const date = new Date().toLocaleDateString("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const langDisplay =
    language === "both"
      ? "Danish & English"
      : language === "danish"
        ? "Danish"
        : "English";

  const children: Paragraph[] = [
    p("CLARITY Export", { heading: HeadingLevel.TITLE }),
    new Paragraph({
      children: [
        new TextRun({ text: `${projectName}  ·  ${date}  ·  ${langDisplay}`, color: "666666", size: 22 }),
      ],
      spacing: { after: 400 },
    }),
  ];

  const langs = language === "both" ? ["danish", "english"] : [language];

  for (const lang of langs) {
    const langItems = items.filter((i) => i.language === lang);
    if (langItems.length === 0) continue;

    if (language === "both") {
      children.push(emptyLine(), p(langLabel(lang), { heading: HeadingLevel.HEADING_1 }));
    }

    const types = [...new Set(langItems.map((i) => i.type))];
    for (const type of types) {
      const typeItems = langItems.filter((i) => i.type === type);
      for (let idx = 0; idx < typeItems.length; idx++) {
        const varLabel = typeItems.length > 1 ? `Variation ${idx + 1}` : "";
        children.push(...buildItemDocx(typeItems[idx], varLabel));
      }
    }
  }

  const doc = new Document({
    creator: "CLARITY",
    title: `${projectName} Content Export`,
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, makeFilename(projectName, "docx"));
}
