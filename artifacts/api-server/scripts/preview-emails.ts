// Renders every email template variant via the pure render* exports of
// src/lib/email and writes them as standalone HTML/.txt files under
// /tmp/email-preview/out for visual inspection.
// Run with: pnpm --filter @workspace/api-server exec tsx scripts/preview-emails.ts
import { writeFileSync, mkdirSync } from "node:fs";

// IMPORTANT: ESM hoists static imports above any top-level statements, so
// setting env vars before a static `import { ... } from "../src/lib/email"`
// would NOT take effect — email.ts reads EMAIL_FROM at module-evaluation time.
// We use a dynamic `await import(...)` after env setup so the module sees the
// expected sender configuration.
process.env.EMAIL_FROM = "CLARITY <noreply@contact.mindswitch.dk>";

const { renderVerificationEmail, renderPasswordResetEmail, renderAdminNotification } =
  await import("../src/lib/email");
type RenderedEmail = Awaited<ReturnType<typeof renderVerificationEmail>>;

const verifyUrl = "https://app.example.com/auth?verify=verify-token-123";
const resetUrl = "https://app.example.com/auth?reset=reset-token-456";

const variants: Array<{ name: string; rendered: RenderedEmail }> = [
  { name: "verify-da", rendered: renderVerificationEmail(verifyUrl, "da") },
  { name: "verify-en", rendered: renderVerificationEmail(verifyUrl, "en") },
  { name: "reset-da", rendered: renderPasswordResetEmail(resetUrl, "da") },
  { name: "reset-en", rendered: renderPasswordResetEmail(resetUrl, "en") },
  {
    name: "admin-new-user",
    rendered: renderAdminNotification({
      kind: "new_user",
      userEmail: "alice@example.com",
    }),
  },
  {
    name: "admin-new-sub",
    rendered: renderAdminNotification({
      kind: "new_subscription",
      userEmail: "bob@example.com",
      plan: "Pro",
      details: { stripe_subscription_id: "sub_1Nxxxxxxxx", amount: "99 DKK/mo" },
    }),
  },
];

mkdirSync("/tmp/email-preview/out", { recursive: true });
const links: string[] = [];
for (const { name, rendered } of variants) {
  writeFileSync(`/tmp/email-preview/out/${name}.html`, rendered.html);
  writeFileSync(`/tmp/email-preview/out/${name}.txt`, rendered.text);
  links.push(
    `<li><a href="${name}.html">${name}.html</a> — <em>${rendered.subject}</em> (<a href="${name}.txt">plain text</a>)</li>`,
  );
}

writeFileSync(
  "/tmp/email-preview/out/index.html",
  `<!doctype html><meta charset="utf-8"><title>Email previews</title>
   <style>body{font-family:system-ui;padding:32px;max-width:640px;margin:auto;background:#f0f0f0}</style>
   <h1>CLARITY email previews</h1><ul>${links.join("\n")}</ul>`,
);

console.log("Wrote", variants.length, "previews to /tmp/email-preview/out/");
for (const { name, rendered } of variants) {
  console.log("-", name, "| subject:", rendered.subject, "| html:", rendered.html.length, "B | text:", rendered.text.length, "B");
}
