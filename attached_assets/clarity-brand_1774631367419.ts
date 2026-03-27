/**
 * clarity-brand.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Complete brand identity for Clarity — AI content system
 * Logo concept: 4DC — Emerald monochrome
 *
 * Usage in any TypeScript / JavaScript project:
 *   import { colors, typography, logo } from "./clarity-brand"
 *
 * All SVG functions return plain SVG strings — no dependencies required.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ─── Colors ───────────────────────────────────────────────────────────────────

export const colors = {
  /** Emerald #059669 — primary accent, used on the three grid blocks */
  accent:   "#059669",
  /** Near-black #0f0f0f — primary dark text and dark background */
  black:    "#0f0f0f",
  /** White #ffffff */
  white:    "#ffffff",
  /** Off-white #f0f0f0 — light background surface */
  lightBg:  "#f0f0f0",
  /** Near-black #0f0f0f — dark background surface (same as black) */
  darkBg:   "#0f0f0f",
} as const;

// ─── Typography ───────────────────────────────────────────────────────────────

export const typography = {
  /** Primary typeface */
  fontFamily:    "'Helvetica Neue', Helvetica, Arial, sans-serif",
  /** Logotype weight — Light */
  fontWeight:    300,
  /** Letter-spacing for wordmark */
  letterSpacing: "4px",
  /** Logotype is always all-caps */
  wordmark:      "CLARITY",
  /** Cap height at base scale equals inner gap of symbol (18px) */
  capHeightBase: 18,
  /** Font size that gives cap height = 18px (cap ratio 0.72) */
  fontSizeBase:  25,
} as const;

// ─── Symbol geometry (internal) ───────────────────────────────────────────────

const B  = 10;          // block size px
const G  = 4;           // gap px
const S  = B + G;       // step = 14
const SW = 4*S - G;     // symbol width  = 50
const SH = 3*S - G;     // symbol height = 38

/** Grid positions that form the C shape (row-col) */
const ON     = new Set(["0-0","0-1","0-2","0-3","1-0","2-0","2-1","2-2","2-3"]);
/** The three accent-colored blocks */
const ACCENT = new Set(["0-3","2-3","1-0"]);

/** Symbol dimensions in pixels at base scale */
export const symbolSize = { width: SW, height: SH } as const;

// ─── SVG generators ───────────────────────────────────────────────────────────

type LockupOptions = {
  /** White text/blocks on dark background */
  dark?:    boolean;
  /** Remove accent color — all blocks same as text color */
  mono?:    boolean;
  /** Wrap in a background rect matching the bg color */
  withBg?:  boolean;
};

/**
 * Returns an SVG string of the full logo lockup (symbol + "CLARITY").
 * The cap height of CLARITY aligns geometrically with the inner gap
 * between the two outer right accent blocks.
 *
 * @example
 * document.getElementById("logo").innerHTML = logo.lockup();
 * document.getElementById("logo-dark").innerHTML = logo.lockup({ dark: true });
 */
function makeLockup(opts: LockupOptions = {}): string {
  const { dark = false, mono = false, withBg = false } = opts;
  const fg     = dark ? colors.white : colors.black;
  const accent = mono ? fg : colors.accent;

  const ROW_H = 80;
  const symY  = (ROW_H - SH) / 2;  // 21 — center symbol vertically
  const bl    = symY + 2 * S;       // 49 — text baseline (cap aligns to inner gap)
  const fs    = 25;
  const ls    = 4;
  const gap   = 20;
  const tw    = 7 * fs * 0.68 + 6 * ls + fs * 0.7;
  const totalW = SW + gap + tw;

  const bgRect = (withBg || dark)
    ? `<rect width="${totalW.toFixed(1)}" height="${ROW_H}" fill="${dark ? colors.black : colors.lightBg}"/>`
    : "";

  let blocks = "";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const key = `${r}-${c}`;
      if (!ON.has(key)) continue;
      blocks += `<rect x="${c*S}" y="${(symY + r*S).toFixed(1)}" width="${B}" height="${B}" rx="${(B*0.22).toFixed(1)}" fill="${ACCENT.has(key) ? accent : fg}"/>`;
    }
  }

  const font = `font-family="${typography.fontFamily}"`;
  const text = `<text x="${SW + gap}" y="${bl}" ${font} font-size="${fs}" font-weight="${typography.fontWeight}" letter-spacing="${ls}" fill="${fg}">${typography.wordmark}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW.toFixed(1)} ${ROW_H}" fill="none">${bgRect}${blocks}${text}</svg>`;
}

/**
 * Returns an SVG string of the symbol mark only.
 *
 * @param padPct  Add padding as a fraction of symbol width (default 0)
 */
function makeSymbol(opts: LockupOptions & { padPct?: number } = {}): string {
  const { dark = false, mono = false, withBg = false, padPct = 0 } = opts;
  const fg     = dark ? colors.white : colors.black;
  const accent = mono ? fg : colors.accent;
  const pad    = SW * padPct;
  const vw     = SW + 2*pad;
  const vh     = SH + 2*pad;
  const bg     = dark ? colors.black : colors.lightBg;
  const bgRect = (withBg || dark) ? `<rect width="${vw.toFixed(1)}" height="${vh.toFixed(1)}" fill="${bg}"/>` : "";

  let blocks = "";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const key = `${r}-${c}`;
      if (!ON.has(key)) continue;
      blocks += `<rect x="${(pad + c*S).toFixed(1)}" y="${(pad + r*S).toFixed(1)}" width="${B}" height="${B}" rx="${(B*0.22).toFixed(1)}" fill="${ACCENT.has(key) ? accent : fg}"/>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw.toFixed(1)} ${vh.toFixed(1)}" fill="none">${bgRect}${blocks}</svg>`;
}

/**
 * Returns an SVG string of the wordmark only ("CLARITY" text).
 */
function makeWordmark(opts: { dark?: boolean } = {}): string {
  const fg  = opts.dark ? colors.white : colors.black;
  const fs  = typography.fontSizeBase;
  const pad = fs * 0.2;
  const tw  = 7 * fs * 0.68 + 6 * 4 + fs * 0.7;
  const h   = fs * 1.3;
  const font = `font-family="${typography.fontFamily}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(tw+pad).toFixed(1)} ${h.toFixed(1)}" fill="none"><text x="0" y="${fs}" ${font} font-size="${fs}" font-weight="${typography.fontWeight}" letter-spacing="4" fill="${fg}">${typography.wordmark}</text></svg>`;
}

/**
 * Returns an SVG favicon (symbol on white square background).
 * @param size  Square size in px (default 32)
 */
function makeFavicon(size = 32): string {
  const pad = size * 0.12;
  const sc  = Math.min((size - 2*pad) / SW, (size - 2*pad) / SH);
  const ox  = (size - SW*sc) / 2;
  const oy  = (size - SH*sc) / 2;
  const b   = B * sc;
  const st  = S * sc;

  let blocks = "";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const key = `${r}-${c}`;
      if (!ON.has(key)) continue;
      blocks += `<rect x="${(ox+c*st).toFixed(2)}" y="${(oy+r*st).toFixed(2)}" width="${b.toFixed(2)}" height="${b.toFixed(2)}" rx="${(b*0.22).toFixed(2)}" fill="${ACCENT.has(key) ? colors.accent : colors.black}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" fill="none"><rect width="${size}" height="${size}" fill="${colors.white}"/>${blocks}</svg>`;
}

/**
 * Returns an SVG app icon (symbol centered on dark rounded-square background).
 * @param size  Square size in px (default 1024)
 */
function makeAppIcon(size = 1024): string {
  const corner = size * 0.22;
  const pad    = size * 0.22;
  const sc     = Math.min((size - 2*pad) / SW, (size - 2*pad) / SH);
  const ox     = (size - SW*sc) / 2;
  const oy     = (size - SH*sc) / 2;
  const b      = B * sc;
  const st     = S * sc;

  let blocks = "";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const key = `${r}-${c}`;
      if (!ON.has(key)) continue;
      blocks += `<rect x="${(ox+c*st).toFixed(2)}" y="${(oy+r*st).toFixed(2)}" width="${b.toFixed(2)}" height="${b.toFixed(2)}" rx="${(b*0.22).toFixed(2)}" fill="${ACCENT.has(key) ? colors.accent : colors.white}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" fill="none"><rect width="${size}" height="${size}" rx="${corner.toFixed(1)}" fill="${colors.black}"/>${blocks}</svg>`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * All logo SVG generators.
 * Each function returns a raw SVG string ready to use as innerHTML
 * or as a data URI / Blob URL.
 *
 * @example — React
 *   <div dangerouslySetInnerHTML={{ __html: logo.lockup() }} />
 *
 * @example — Vanilla JS
 *   document.getElementById("logo").innerHTML = logo.lockup({ dark: true });
 *
 * @example — as <img> src
 *   const src = "data:image/svg+xml," + encodeURIComponent(logo.lockup());
 *   <img src={src} alt="Clarity" />
 */
export const logo = {
  /** Full lockup: symbol + wordmark */
  lockup:   makeLockup,
  /** Symbol/icon mark only */
  symbol:   makeSymbol,
  /** "CLARITY" wordmark only */
  wordmark: makeWordmark,
  /** Favicon SVG (symbol on white square) */
  favicon:  makeFavicon,
  /** App icon SVG (symbol on dark rounded square) */
  appIcon:  makeAppIcon,
} as const;
