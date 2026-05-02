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

const footerText: Record<Locale, string> = {
  da: "Du modtager denne email fra CLARITY. Hvis du ikke har oprettet en konto, kan du ignorere denne email.",
  en: "You received this email from CLARITY. If you did not create an account, you can safely ignore this email.",
};

function baseTemplate(title: string, preheader: string, body: string, locale: Locale = "da"): string {
  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #f0f2f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; -webkit-font-smoothing: antialiased; }
  .preheader { display: none; max-height: 0; overflow: hidden; }
  .wrapper { padding: 48px 16px; }
  .card { background: #ffffff; border-radius: 16px; max-width: 480px; margin: 0 auto; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  .header { padding: 32px 40px 0; }
  .logo { display: flex; align-items: center; gap: 8px; }
  .logo-icon { font-size: 16px; }
  .logo-name { font-size: 13px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #111827; }
  .body { padding: 28px 40px 36px; }
  h1 { font-size: 22px; font-weight: 700; color: #111827; line-height: 1.3; margin-bottom: 12px; }
  p { font-size: 14px; color: #6b7280; line-height: 1.6; margin-bottom: 16px; }
  .cta { display: inline-block; margin: 8px 0 20px; background: #2563eb; color: #ffffff !important; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 10px; }
  .divider { height: 1px; background: #f3f4f6; margin: 20px 0; }
  .link-fallback { font-size: 12px; color: #9ca3af; word-break: break-all; }
  .link-fallback a { color: #6b7280; }
  .footer { padding: 20px 40px; background: #f9fafb; border-top: 1px solid #f3f4f6; }
  .footer p { font-size: 11px; color: #9ca3af; margin: 0; }
</style>
</head>
<body>
<span class="preheader">${preheader}</span>
<div class="wrapper">
  <div class="card">
    <div class="header">
      <div class="logo">
        <span class="logo-icon">⚡</span>
        <span class="logo-name">CLARITY</span>
      </div>
    </div>
    <div class="body">
      ${body}
    </div>
    <div class="footer">
      <p>${footerText[locale]}</p>
    </div>
  </div>
</div>
</body>
</html>`;
}

const resetEmailContent: Record<Locale, { subject: string; title: string; preheader: string; body: (url: string) => string }> = {
  da: {
    subject: "Nulstil din adgangskode",
    title: "Nulstil din adgangskode — CLARITY",
    preheader: "Klik på linket herunder for at nulstille din adgangskode.",
    body: (resetUrl) => `
    <h1>Nulstil din adgangskode</h1>
    <p>Vi har modtaget en anmodning om at nulstille adgangskoden til din CLARITY-konto. Klik på knappen herunder for at vælge en ny adgangskode.</p>
    <a href="${resetUrl}" class="cta">Nulstil adgangskode</a>
    <p>Linket er gyldigt i <strong>1 time</strong>. Hvis du ikke har anmodet om dette, kan du ignorere denne email — din konto er sikker.</p>
    <div class="divider"></div>
    <p class="link-fallback">Virker knappen ikke? Kopiér dette link i din browser:<br/><a href="${resetUrl}">${resetUrl}</a></p>
    `,
  },
  en: {
    subject: "Reset your password",
    title: "Reset your password — CLARITY",
    preheader: "Click the link below to reset your password.",
    body: (resetUrl) => `
    <h1>Reset your password</h1>
    <p>We received a request to reset the password for your CLARITY account. Click the button below to choose a new password.</p>
    <a href="${resetUrl}" class="cta">Reset password</a>
    <p>This link is valid for <strong>1 hour</strong>. If you did not request this, you can ignore this email — your account is safe.</p>
    <div class="divider"></div>
    <p class="link-fallback">Button not working? Copy this link into your browser:<br/><a href="${resetUrl}">${resetUrl}</a></p>
    `,
  },
};

const verifyEmailContent: Record<Locale, { subject: string; title: string; preheader: string; body: (url: string) => string }> = {
  da: {
    subject: "Bekræft din email — CLARITY",
    title: "Bekræft din email — CLARITY",
    preheader: "Ét klik og du er klar til at bruge CLARITY.",
    body: (verifyUrl) => `
    <h1>Velkommen til CLARITY</h1>
    <p>Tak fordi du oprettede en konto. Klik på knappen herunder for at bekræfte din email og aktivere din konto.</p>
    <a href="${verifyUrl}" class="cta">Bekræft min email</a>
    <p>Linket er gyldigt i <strong>24 timer</strong>. Hvis du ikke har oprettet en konto, kan du ignorere denne email.</p>
    <div class="divider"></div>
    <p class="link-fallback">Virker knappen ikke? Kopiér dette link i din browser:<br/><a href="${verifyUrl}">${verifyUrl}</a></p>
    `,
  },
  en: {
    subject: "Verify your email — CLARITY",
    title: "Verify your email — CLARITY",
    preheader: "One click and you're ready to use CLARITY.",
    body: (verifyUrl) => `
    <h1>Welcome to CLARITY</h1>
    <p>Thanks for creating an account. Click the button below to verify your email and activate your account.</p>
    <a href="${verifyUrl}" class="cta">Verify my email</a>
    <p>This link is valid for <strong>24 hours</strong>. If you did not create an account, you can ignore this email.</p>
    <div class="divider"></div>
    <p class="link-fallback">Button not working? Copy this link into your browser:<br/><a href="${verifyUrl}">${verifyUrl}</a></p>
    `,
  },
};

export async function sendPasswordResetEmail(to: string, token: string, locale: Locale = "da"): Promise<void> {
  const resetUrl = `${getAppUrl()}/auth?reset=${token}`;
  const content = resetEmailContent[locale];
  const html = baseTemplate(content.title, content.preheader, content.body(resetUrl), locale);

  const resend = getResend();
  const { error } = await resend.emails.send({
    from: getFrom(),
    to,
    subject: content.subject,
    html,
  });

  if (error) {
    console.error("Failed to send password reset email:", error);
    throw new Error("Failed to send password reset email");
  }
}

// ── Admin notifications ────────────────────────────────────────────────────────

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

function adminTemplate(title: string, rows: Array<[string, string]>): string {
  const rowsHtml = rows
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#0f0f0f;font-weight:600;width:30%;vertical-align:top;">${k}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#0f0f0f;word-break:break-word;">${v}</td>
      </tr>`
    )
    .join("");
  return `<!DOCTYPE html>
<html lang="da">
<head><meta charset="UTF-8" /><title>${title} — CLARITY</title></head>
<body style="margin:0;padding:32px 16px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,sans-serif;">
  <div style="max-width:520px;margin:0 auto;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
    <div style="padding:20px 24px;background:#0f0f0f;color:#ffffff;font-size:13px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;">CLARITY · ADMIN</div>
    <div style="padding:24px;">
      <h1 style="margin:0 0 16px;font-size:18px;color:#0f0f0f;font-weight:600;">${title}</h1>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">${rowsHtml}</table>
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(s: string | number | null | undefined): string {
  if (s === null || s === undefined) return "—";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendAdminNotification(opts: AdminNotificationOptions): Promise<void> {
  const adminTo = getAdminNotificationTo();
  if (!adminTo) {
    console.warn(
      `[Admin notification] Skipped (${opts.kind}) — ADMIN_NOTIFICATION_EMAIL is not configured.`
    );
    return;
  }

  const subject = adminSubjects[opts.kind];
  const title = adminTitles[opts.kind];

  const rows: Array<[string, string]> = [];
  if (opts.userEmail) rows.push(["Bruger", escapeHtml(opts.userEmail)]);
  if (opts.plan) rows.push(["Plan", escapeHtml(opts.plan)]);
  if (opts.details) {
    for (const [key, value] of Object.entries(opts.details)) {
      rows.push([escapeHtml(key), escapeHtml(value)]);
    }
  }
  rows.push(["Tidspunkt", escapeHtml(new Date().toISOString())]);

  const html = adminTemplate(title, rows);

  const resend = getResend();
  const { error } = await resend.emails.send({
    from: getFrom(),
    to: adminTo,
    subject,
    html,
  });

  if (error) {
    console.error(`[Admin notification] Failed to send (${opts.kind}):`, error);
  }
}

export async function sendVerificationEmail(to: string, token: string, locale: Locale = "da"): Promise<void> {
  const verifyUrl = `${getAppUrl()}/auth?verify=${token}`;
  const content = verifyEmailContent[locale];
  const html = baseTemplate(content.title, content.preheader, content.body(verifyUrl), locale);

  const resend = getResend();
  const { error } = await resend.emails.send({
    from: getFrom(),
    to,
    subject: content.subject,
    html,
  });

  if (error) {
    console.error("Failed to send verification email:", error);
    throw new Error("Failed to send verification email");
  }
}
