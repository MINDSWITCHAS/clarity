import { Resend } from "resend";

// ── Sender configuration ──────────────────────────────────────────────────────
// EMAIL_FROM is the single source of truth for the outbound sender address.
// It must be a Resend-verified sender (e.g. "CLARITY <noreply@yourdomain.com>").
// We read it at module load and fail loudly in production if it's missing —
// silently falling back to a shared test sender (like onboarding@resend.dev)
// would cause deliverability problems and leak the wrong brand.

function loadRequiredEmailEnv(name: string, exampleValue: string): string {
  const v = process.env[name];
  if (v && v.trim().length > 0) return v.trim();
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `${name} is not set. Configure it (e.g. "${exampleValue}") before starting the server.`
    );
  }
  console.warn(
    `[email] ${name} is not set — related outgoing emails will fail until it is configured.`
  );
  return "";
}

function loadOptionalEmailEnv(name: string, exampleValue: string): string {
  const v = process.env[name];
  if (v && v.trim().length > 0) return v.trim();
  console.warn(
    `[email] ${name} is not set (example: "${exampleValue}") — emails that depend on it ` +
    `will be skipped, but the server will continue to start so user-facing flows keep working.`
  );
  return "";
}

const EMAIL_FROM: string = loadRequiredEmailEnv(
  "EMAIL_FROM",
  "CLARITY <noreply@contact.mindswitch.dk>"
);

const ADMIN_NOTIFICATION_EMAIL: string = loadOptionalEmailEnv(
  "ADMIN_NOTIFICATION_EMAIL",
  "clarity@mindswitch.dk"
);

function getResend(): Resend {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set");
  return new Resend(key);
}

function getFrom(): string {
  if (!EMAIL_FROM) {
    throw new Error("EMAIL_FROM is not configured — cannot send email");
  }
  return EMAIL_FROM;
}

function getAdminNotificationTo(): string | null {
  return ADMIN_NOTIFICATION_EMAIL || null;
}

export function getAppUrl(): string {
  return (
    process.env.APP_URL ??
    (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null) ??
    "http://localhost:5173"
  );
}

type Locale = "en" | "da";

// ── Brand tokens ──────────────────────────────────────────────────────────────
// Pulled from the CLARITY brand spec + the in-app design tokens. Inlined here
// because email clients strip <style> blocks and CSS variables; every template
// uses these as plain string literals.
const BRAND = {
  bg: "#F7F5F2",          // warm beige (page background)
  surface: "#FFFFFF",     // card surface
  ink: "#0F0F0F",         // near-black, used for headings, logo blocks
  body: "#3A3A3A",        // body text — dark enough for AA on white
  muted: "#6B6B6B",       // secondary text
  border: "#E5E2DD",      // warm grey border
  emerald: "#059669",     // brand accent (logo)
  brandBlue: "#4C6FFF",   // in-app primary CTA
  brandBlueDark: "#3B5BDB", // CTA hover / shadow tint
  footerBg: "#F0EEED",    // sidebar / footer surface (slightly warmer than bg)
};

// Single quotes around "Helvetica Neue" so the stack can be interpolated
// safely inside `style="..."` attributes without breaking attribute parsing.
const FONT_STACK = `-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Helvetica, Arial, sans-serif`;

const footerText: Record<Locale, string> = {
  da: "Du modtager denne email fra CLARITY. Hvis du ikke har oprettet en konto, kan du ignorere den.",
  en: "You received this email from CLARITY. If you did not create an account, you can safely ignore this email.",
};

const tagline: Record<Locale, string> = {
  da: "Skriv klart. Tænk klart.",
  en: "Write clearly. Think clearly.",
};

// ── Logo as table-rendered grid blocks ────────────────────────────────────────
// SVG and base64 PNGs both have spotty support across email clients (Gmail web
// strips inline SVG; Outlook can mangle base64 data URIs). A pure HTML/table
// rendering of the 4×3 grid mark is bulletproof: every client renders coloured
// table cells, blocked images don't break it, and it scales correctly.
//
// The grid mirrors the brand spec — 10px blocks with 4px gaps, three accent
// blocks in emerald (top-right, mid-left, bottom-right). The wordmark is a
// separate table cell to its right so the symbol + wordmark stay aligned.
function brandLogoHtml(): string {
  // Build the 3 grid rows. Each "on" cell is a coloured 10×10 block; "off"
  // cells are an empty 10×10 spacer (kept as a cell so the column widths line
  // up). Between rows we insert a 4px-tall spacer row.
  type Cell = "ink" | "emerald" | "off";
  const rows: Cell[][] = [
    // Row 0: ███ ▣
    ["ink", "ink", "ink", "emerald"],
    // Row 1: ▣ . . .
    ["emerald", "off", "off", "off"],
    // Row 2: ███ ▣
    ["ink", "ink", "ink", "emerald"],
  ];

  const block = (color: string): string =>
    `<td width="10" height="10" bgcolor="${color}" style="width:10px;height:10px;line-height:10px;font-size:0;background-color:${color};mso-line-height-rule:exactly;">&nbsp;</td>`;
  const off = `<td width="10" height="10" style="width:10px;height:10px;line-height:10px;font-size:0;mso-line-height-rule:exactly;">&nbsp;</td>`;
  const gapCell = `<td width="4" height="10" style="width:4px;height:10px;line-height:10px;font-size:0;mso-line-height-rule:exactly;">&nbsp;</td>`;
  const rowGap = `<tr><td colspan="7" height="4" style="height:4px;line-height:4px;font-size:0;mso-line-height-rule:exactly;">&nbsp;</td></tr>`;

  const renderRow = (cells: Cell[]): string => {
    const tds = cells
      .map((c) => (c === "ink" ? block(BRAND.ink) : c === "emerald" ? block(BRAND.emerald) : off))
      .join(gapCell);
    return `<tr>${tds}</tr>`;
  };

  const gridRows = rows.map(renderRow).join(rowGap);

  // Outer table: [ symbol ] [ 14px gap ] [ wordmark ]
  return `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
  <tr>
    <td valign="middle" style="padding:0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
        ${gridRows}
      </table>
    </td>
    <td width="14" style="width:14px;font-size:0;line-height:0;">&nbsp;</td>
    <td valign="middle" style="padding:0;">
      <span style="font-family:${FONT_STACK};font-weight:300;font-size:22px;letter-spacing:0.2em;color:${BRAND.ink};text-transform:uppercase;line-height:1;">CLARITY</span>
    </td>
  </tr>
</table>`.trim();
}

// ── User-facing email shell ───────────────────────────────────────────────────
function baseTemplate(
  title: string,
  preheader: string,
  body: string,
  locale: Locale = "da",
): string {
  const logo = brandLogoHtml();
  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html lang="${locale}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light dark" />
<meta name="supported-color-schemes" content="light dark" />
<title>${title}</title>
<!--[if mso]>
<style type="text/css">
  table, td, div, p, a { font-family: Helvetica, Arial, sans-serif !important; }
</style>
<![endif]-->
<style type="text/css">
  body, table, td, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
  table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }
  img { -ms-interpolation-mode:bicubic; border:0; outline:none; text-decoration:none; }
  body { margin:0 !important; padding:0 !important; width:100% !important; background-color:${BRAND.bg}; }
  a { color:${BRAND.brandBlue}; text-decoration:underline; }
  /* Card stays light even when client forces dark mode — the in-card colours
     are tuned for a white surface and look broken if inverted. */
  .clarity-card { color-scheme: light only; }
  @media (prefers-color-scheme: dark) {
    body, .clarity-page-bg { background-color:#15161A !important; }
    .clarity-footer-text { color:#9CA3AF !important; }
  }
  @media only screen and (max-width: 520px) {
    .clarity-card { width:100% !important; border-radius:0 !important; }
    .clarity-pad { padding-left:24px !important; padding-right:24px !important; }
    .clarity-h1 { font-size:22px !important; }
    .clarity-cta { display:block !important; width:100% !important; box-sizing:border-box; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${BRAND.bg};font-family:${FONT_STACK};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${BRAND.bg};">${preheader}</div>
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${BRAND.bg};">${"&#847;&zwnj;&nbsp;".repeat(60)}</div>

<table role="presentation" class="clarity-page-bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.bg}" style="background-color:${BRAND.bg};">
  <tr>
    <td align="center" style="padding:48px 16px;">

      <table role="presentation" class="clarity-card" width="520" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.surface}" style="width:520px;max-width:520px;background-color:${BRAND.surface};border:1px solid ${BRAND.border};border-radius:16px;overflow:hidden;">
        <tr>
          <td class="clarity-pad" style="padding:32px 40px 0 40px;">
            ${logo}
          </td>
        </tr>
        <tr>
          <td class="clarity-pad" style="padding:28px 40px 36px 40px;font-family:${FONT_STACK};">
            ${body}
          </td>
        </tr>
        <tr>
          <td class="clarity-pad" bgcolor="${BRAND.footerBg}" style="padding:20px 40px;background-color:${BRAND.footerBg};border-top:1px solid ${BRAND.border};">
            <p class="clarity-footer-text" style="margin:0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:${BRAND.muted};">${footerText[locale]}</p>
          </td>
        </tr>
      </table>

      <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:520px;max-width:520px;">
        <tr>
          <td align="center" style="padding:20px 16px 8px;font-family:${FONT_STACK};font-size:11px;line-height:1.5;color:${BRAND.muted};">
            CLARITY · ${tagline[locale]}
          </td>
        </tr>
      </table>

    </td>
  </tr>
</table>
</body>
</html>`;
}

// ── CTA helper (Outlook-safe button) ──────────────────────────────────────────
// Uses the VML "bulletproof button" pattern so Outlook on Windows renders a
// real rounded button, while every other client uses the regular <a>.
function ctaButton(href: string, label: string): string {
  const bg = BRAND.brandBlue;
  const border = BRAND.brandBlueDark;
  return `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
  <tr>
    <td align="center" bgcolor="${bg}" style="border-radius:10px;background-color:${bg};">
      <!--[if mso]>
      <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word"
        href="${href}" style="height:46px;v-text-anchor:middle;width:240px;" arcsize="22%" strokecolor="${border}" fillcolor="${bg}">
        <w:anchorlock/>
        <center style="color:#ffffff;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;letter-spacing:0.01em;">${label}</center>
      </v:roundrect>
      <![endif]-->
      <!--[if !mso]><!-- -->
      <a class="clarity-cta" href="${href}" style="display:inline-block;background-color:${bg};color:#ffffff;font-family:${FONT_STACK};font-size:15px;font-weight:600;line-height:1;text-decoration:none;padding:15px 32px;border-radius:10px;border:1px solid ${border};">${label}</a>
      <!--<![endif]-->
    </td>
  </tr>
</table>`.trim();
}

// ── Email content (HTML body fragments + plain-text twins) ────────────────────
type EmailBundle = {
  subject: string;
  title: string;
  preheader: string;
  html: (url: string) => string;
  text: (url: string) => string;
};

const verifyEmailContent: Record<Locale, EmailBundle> = {
  da: {
    subject: "Bekræft din email — CLARITY",
    title: "Bekræft din email — CLARITY",
    preheader: "Ét klik og du er klar til at bruge CLARITY.",
    html: (verifyUrl) => `
      <h1 class="clarity-h1" style="margin:0 0 14px;font-family:${FONT_STACK};font-size:24px;line-height:1.25;font-weight:600;color:${BRAND.ink};letter-spacing:-0.01em;">Velkommen til CLARITY</h1>
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:15px;line-height:1.6;color:${BRAND.body};">Tak fordi du oprettede en konto. Bekræft din email for at aktivere din konto og komme i gang.</p>
      ${ctaButton(verifyUrl, "Bekræft min email")}
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:14px;line-height:1.6;color:${BRAND.muted};">Linket er gyldigt i <strong style="color:${BRAND.body};">24 timer</strong>. Hvis du ikke har oprettet en konto, kan du roligt ignorere denne email.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;border-top:1px solid ${BRAND.border};">
        <tr><td style="padding-top:18px;font-family:${FONT_STACK};font-size:12px;line-height:1.6;color:${BRAND.muted};word-break:break-all;">
          Virker knappen ikke? Kopiér dette link i din browser:<br/>
          <a href="${verifyUrl}" style="color:${BRAND.brandBlue};text-decoration:underline;">${verifyUrl}</a>
        </td></tr>
      </table>
    `,
    text: (verifyUrl) =>
      [
        "Velkommen til CLARITY",
        "",
        "Tak fordi du oprettede en konto. Bekræft din email for at aktivere din konto:",
        verifyUrl,
        "",
        "Linket er gyldigt i 24 timer. Hvis du ikke har oprettet en konto, kan du ignorere denne email.",
        "",
        "—",
        "CLARITY · Skriv klart. Tænk klart.",
      ].join("\n"),
  },
  en: {
    subject: "Verify your email — CLARITY",
    title: "Verify your email — CLARITY",
    preheader: "One click and you're ready to use CLARITY.",
    html: (verifyUrl) => `
      <h1 class="clarity-h1" style="margin:0 0 14px;font-family:${FONT_STACK};font-size:24px;line-height:1.25;font-weight:600;color:${BRAND.ink};letter-spacing:-0.01em;">Welcome to CLARITY</h1>
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:15px;line-height:1.6;color:${BRAND.body};">Thanks for creating an account. Verify your email to activate your account and get started.</p>
      ${ctaButton(verifyUrl, "Verify my email")}
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:14px;line-height:1.6;color:${BRAND.muted};">This link is valid for <strong style="color:${BRAND.body};">24 hours</strong>. If you did not create an account, you can safely ignore this email.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;border-top:1px solid ${BRAND.border};">
        <tr><td style="padding-top:18px;font-family:${FONT_STACK};font-size:12px;line-height:1.6;color:${BRAND.muted};word-break:break-all;">
          Button not working? Copy this link into your browser:<br/>
          <a href="${verifyUrl}" style="color:${BRAND.brandBlue};text-decoration:underline;">${verifyUrl}</a>
        </td></tr>
      </table>
    `,
    text: (verifyUrl) =>
      [
        "Welcome to CLARITY",
        "",
        "Thanks for creating an account. Verify your email to activate your account:",
        verifyUrl,
        "",
        "This link is valid for 24 hours. If you did not create an account, you can ignore this email.",
        "",
        "—",
        "CLARITY · Write clearly. Think clearly.",
      ].join("\n"),
  },
};

const resetEmailContent: Record<Locale, EmailBundle> = {
  da: {
    subject: "Nulstil din adgangskode",
    title: "Nulstil din adgangskode — CLARITY",
    preheader: "Klik på linket herunder for at nulstille din adgangskode.",
    html: (resetUrl) => `
      <h1 class="clarity-h1" style="margin:0 0 14px;font-family:${FONT_STACK};font-size:24px;line-height:1.25;font-weight:600;color:${BRAND.ink};letter-spacing:-0.01em;">Nulstil din adgangskode</h1>
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:15px;line-height:1.6;color:${BRAND.body};">Vi har modtaget en anmodning om at nulstille adgangskoden til din CLARITY-konto. Klik på knappen herunder for at vælge en ny.</p>
      ${ctaButton(resetUrl, "Nulstil adgangskode")}
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:14px;line-height:1.6;color:${BRAND.muted};">Linket er gyldigt i <strong style="color:${BRAND.body};">1 time</strong>. Hvis du ikke har anmodet om dette, kan du ignorere denne email — din konto er sikker.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;border-top:1px solid ${BRAND.border};">
        <tr><td style="padding-top:18px;font-family:${FONT_STACK};font-size:12px;line-height:1.6;color:${BRAND.muted};word-break:break-all;">
          Virker knappen ikke? Kopiér dette link i din browser:<br/>
          <a href="${resetUrl}" style="color:${BRAND.brandBlue};text-decoration:underline;">${resetUrl}</a>
        </td></tr>
      </table>
    `,
    text: (resetUrl) =>
      [
        "Nulstil din adgangskode",
        "",
        "Vi har modtaget en anmodning om at nulstille adgangskoden til din CLARITY-konto.",
        "Åbn dette link for at vælge en ny adgangskode:",
        resetUrl,
        "",
        "Linket er gyldigt i 1 time. Hvis du ikke har anmodet om dette, kan du ignorere denne email — din konto er sikker.",
        "",
        "—",
        "CLARITY · Skriv klart. Tænk klart.",
      ].join("\n"),
  },
  en: {
    subject: "Reset your password",
    title: "Reset your password — CLARITY",
    preheader: "Click the link below to reset your password.",
    html: (resetUrl) => `
      <h1 class="clarity-h1" style="margin:0 0 14px;font-family:${FONT_STACK};font-size:24px;line-height:1.25;font-weight:600;color:${BRAND.ink};letter-spacing:-0.01em;">Reset your password</h1>
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:15px;line-height:1.6;color:${BRAND.body};">We received a request to reset the password for your CLARITY account. Click the button below to choose a new one.</p>
      ${ctaButton(resetUrl, "Reset password")}
      <p style="margin:0 0 20px;font-family:${FONT_STACK};font-size:14px;line-height:1.6;color:${BRAND.muted};">This link is valid for <strong style="color:${BRAND.body};">1 hour</strong>. If you did not request this, you can ignore this email — your account is safe.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;border-top:1px solid ${BRAND.border};">
        <tr><td style="padding-top:18px;font-family:${FONT_STACK};font-size:12px;line-height:1.6;color:${BRAND.muted};word-break:break-all;">
          Button not working? Copy this link into your browser:<br/>
          <a href="${resetUrl}" style="color:${BRAND.brandBlue};text-decoration:underline;">${resetUrl}</a>
        </td></tr>
      </table>
    `,
    text: (resetUrl) =>
      [
        "Reset your password",
        "",
        "We received a request to reset the password for your CLARITY account.",
        "Open this link to choose a new password:",
        resetUrl,
        "",
        "This link is valid for 1 hour. If you did not request this, you can ignore this email — your account is safe.",
        "",
        "—",
        "CLARITY · Write clearly. Think clearly.",
      ].join("\n"),
  },
};

// Pure renderers — exported so they're easy to preview/snapshot/test without
// touching the Resend SDK. The send* wrappers below add the network side.
export type RenderedEmail = { subject: string; html: string; text: string };

export function renderPasswordResetEmail(resetUrl: string, locale: Locale = "da"): RenderedEmail {
  const content = resetEmailContent[locale];
  return {
    subject: content.subject,
    html: baseTemplate(content.title, content.preheader, content.html(resetUrl), locale),
    text: content.text(resetUrl),
  };
}

export function renderVerificationEmail(verifyUrl: string, locale: Locale = "da"): RenderedEmail {
  const content = verifyEmailContent[locale];
  return {
    subject: content.subject,
    html: baseTemplate(content.title, content.preheader, content.html(verifyUrl), locale),
    text: content.text(verifyUrl),
  };
}

export async function sendPasswordResetEmail(to: string, token: string, locale: Locale = "da"): Promise<void> {
  const resetUrl = `${getAppUrl()}/auth?reset=${token}`;
  const { subject, html, text } = renderPasswordResetEmail(resetUrl, locale);

  const resend = getResend();
  const { error } = await resend.emails.send({
    from: getFrom(),
    to,
    subject,
    html,
    text,
  });

  if (error) {
    console.error("Failed to send password reset email:", error);
    throw new Error("Failed to send password reset email");
  }
}

export async function sendVerificationEmail(to: string, token: string, locale: Locale = "da"): Promise<void> {
  const verifyUrl = `${getAppUrl()}/auth?verify=${token}`;
  const { subject, html, text } = renderVerificationEmail(verifyUrl, locale);

  const resend = getResend();
  const { error } = await resend.emails.send({
    from: getFrom(),
    to,
    subject,
    html,
    text,
  });

  if (error) {
    console.error("Failed to send verification email:", error);
    throw new Error("Failed to send verification email");
  }
}

// ── Admin notifications ───────────────────────────────────────────────────────

export type AdminNotificationKind =
  | "new_user"
  | "new_subscription"
  | "subscription_cancelled";

interface AdminNotificationOptions {
  kind: AdminNotificationKind;
  userEmail?: string;
  plan?: string;
  details?: Record<string, string | number | null | undefined>;
}

const adminSubjects: Record<AdminNotificationKind, string> = {
  new_user: "[CLARITY] Ny bruger oprettet",
  new_subscription: "[CLARITY] Ny betalt opgradering",
  subscription_cancelled: "[CLARITY] Abonnement opsagt",
};

const adminTitles: Record<AdminNotificationKind, string> = {
  new_user: "Ny bruger oprettet",
  new_subscription: "Ny betalt opgradering",
  subscription_cancelled: "Abonnement opsagt",
};

// Internal admin emails reuse the same brand frame as user-facing emails so
// inbox previews are immediately recognisable as CLARITY. The body switches to
// a tighter "data row" layout with a small "ADMIN" pill so it visually reads
// as an internal notification rather than a transactional user email.
function adminTemplate(title: string, rows: Array<[string, string]>): string {
  const rowsHtml = rows
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid ${BRAND.border};font-family:${FONT_STACK};font-size:13px;color:${BRAND.muted};font-weight:500;width:34%;vertical-align:top;letter-spacing:0.02em;">${k}</td>
        <td style="padding:10px 0 10px 16px;border-bottom:1px solid ${BRAND.border};font-family:${FONT_STACK};font-size:14px;color:${BRAND.ink};word-break:break-word;font-weight:500;">${v}</td>
      </tr>`
    )
    .join("");

  const innerBody = `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">
      <tr>
        <td bgcolor="${BRAND.ink}" style="background-color:${BRAND.ink};color:#ffffff;font-family:${FONT_STACK};font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;padding:6px 12px;border-radius:999px;">ADMIN</td>
      </tr>
    </table>
    <h1 class="clarity-h1" style="margin:0 0 18px;font-family:${FONT_STACK};font-size:22px;line-height:1.25;font-weight:600;color:${BRAND.ink};letter-spacing:-0.01em;">${title}</h1>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">${rowsHtml}</table>
  `;

  return baseTemplate(`${title} — CLARITY`, title, innerBody, "da");
}

function adminPlainText(title: string, rows: Array<[string, string]>): string {
  // `rows` arrives raw (not HTML-escaped) from `renderAdminNotification`, so we
  // can drop them straight into plaintext without worrying about entities.
  const lines = [
    "[CLARITY · ADMIN]",
    title,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    "—",
    "CLARITY",
  ];
  return lines.join("\n");
}

function escapeHtml(s: string | number | null | undefined): string {
  if (s === null || s === undefined) return "—";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderAdminNotification(opts: AdminNotificationOptions): RenderedEmail {
  const subject = adminSubjects[opts.kind];
  const title = adminTitles[opts.kind];

  // Keep raw rows for plain-text rendering and a separately-escaped copy for
  // HTML, so the .txt body shows real values (not "&amp;") while the HTML
  // body remains injection-safe.
  const rawRows: Array<[string, string]> = [];
  if (opts.userEmail) rawRows.push(["Bruger", String(opts.userEmail)]);
  if (opts.plan) rawRows.push(["Plan", String(opts.plan)]);
  if (opts.details) {
    for (const [key, value] of Object.entries(opts.details)) {
      rawRows.push([String(key), value === null || value === undefined ? "—" : String(value)]);
    }
  }
  rawRows.push(["Tidspunkt", new Date().toISOString()]);

  const htmlRows: Array<[string, string]> = rawRows.map(([k, v]) => [escapeHtml(k), escapeHtml(v)]);

  return {
    subject,
    html: adminTemplate(title, htmlRows),
    text: adminPlainText(title, rawRows),
  };
}

export async function sendAdminNotification(opts: AdminNotificationOptions): Promise<void> {
  const adminTo = getAdminNotificationTo();
  if (!adminTo) {
    console.warn(
      `[Admin notification] Skipped (${opts.kind}) — ADMIN_NOTIFICATION_EMAIL is not configured.`
    );
    return;
  }

  const { subject, html, text } = renderAdminNotification(opts);

  const resend = getResend();
  const { error } = await resend.emails.send({
    from: getFrom(),
    to: adminTo,
    subject,
    html,
    text,
  });

  if (error) {
    console.error(`[Admin notification] Failed to send (${opts.kind}):`, error);
  }
}
