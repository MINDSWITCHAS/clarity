---
title: Resend domain & sender setup — user checklist
---

# Resend domain setup — what you need to do

This is the manual half of Task #105. The code side is done: `EMAIL_FROM` is now the single source of truth for the outbound sender, with no insecure fallback to the shared Resend test address. The remaining work is in the **Resend dashboard** and your **DNS provider**.

The chosen sender is **`noreply@contact.mindswitch.dk`** (a subdomain of `mindswitch.dk`). Using a `contact.` subdomain is the recommended pattern: it keeps your transactional email reputation isolated from your main `mindswitch.dk` mailbox, and the DNS records sit on a clean subdomain instead of competing with any existing records on the apex.

---

## Part A — Add the domain in Resend

1. Open https://resend.com/domains and sign in with the account that owns `RESEND_API_KEY`.
2. Click **Add Domain**.
3. Enter `contact.mindswitch.dk` (not `mindswitch.dk` — we want the subdomain).
4. Pick the region closest to your users (EU works well for Danish users).
5. Click **Add**. Resend will show you a list of DNS records to add. Keep that page open.

---

## Part B — Add the DNS records

Resend will show you **4 records** for the `contact.mindswitch.dk` subdomain. Add them at your DNS provider (the registrar that controls `mindswitch.dk`).

The exact values are generated per domain — copy them from the Resend page rather than this checklist. They will look roughly like this:

| Type  | Name (Host)                           | Value                                                    | Purpose                                                              |
|-------|---------------------------------------|----------------------------------------------------------|----------------------------------------------------------------------|
| MX    | `send.contact.mindswitch.dk`          | `feedback-smtp.<region>.amazonses.com` (priority 10)     | Bounces and feedback loop                                            |
| TXT   | `send.contact.mindswitch.dk`          | `v=spf1 include:amazonses.com ~all`                      | SPF — authorizes Resend to send on your behalf                       |
| TXT   | `resend._domainkey.contact.mindswitch.dk` | Long `p=...` public key Resend gives you             | DKIM — cryptographic proof that the mail came from Resend            |
| TXT   | `_dmarc.contact.mindswitch.dk`        | `v=DMARC1; p=none;` (Resend recommends; safe to start)   | DMARC — tells receivers what to do if SPF/DKIM fail                  |

### Notes when entering the records

- Some DNS providers want you to **omit the trailing domain** (enter just `send` instead of `send.contact.mindswitch.dk`). If you see your records appearing as `send.contact.mindswitch.dk.contact.mindswitch.dk`, drop the trailing part.
- The DKIM TXT value is long. Most providers handle it fine; if yours complains about length, paste it as one line — it gets split into 255-char chunks automatically.
- If you already have a DMARC record at `_dmarc.mindswitch.dk` for the apex, you do **not** need to duplicate it for the subdomain — DMARC inherits down. But adding one explicitly for `contact.mindswitch.dk` is harmless.

### TTL

Use the default TTL your provider suggests (usually 3600 / 1 hour). After verification, you can lower it if you want.

---

## Part C — Verify in Resend

1. Back on the Resend domain page, click **Verify**.
2. Wait. DNS propagation usually takes a few minutes but can take up to 24 hours. Refresh and click Verify again every 5–10 minutes.
3. Each record will go from "Not Started" → "Pending" → "Verified" (green check). All 4 must be green.

---

## Part D — Tell us when it's verified

Once Resend shows the domain as **Verified**, reply with "Resend domain verified" and we will:

1. Trigger one verification email through the live `/api/auth/signup` flow with a throwaway address you provide (or one we generate) so you can confirm it lands in the inbox **from `noreply@contact.mindswitch.dk`** (not `onboarding@resend.dev`).
2. Trigger one admin notification email by signing up that throwaway user, and confirm it lands in `clarity@mindswitch.dk`.
3. Mark this task fully complete.

---

## Part E — Optional: change the admin inbox

The admin notification target (`ADMIN_NOTIFICATION_EMAIL`) is now set explicitly to `clarity@mindswitch.dk` in the shared env. If you want admin notifications going somewhere else (a personal email, a Slack-to-email bridge, a shared inbox), tell us the new address and we'll update it.

---

## What is already done (no action needed from you)

- Code change: `artifacts/api-server/src/lib/email.ts` no longer falls back to `onboarding@resend.dev`. In production it will refuse to start if `EMAIL_FROM` is missing — making misconfiguration impossible to ship silently.
- Env var: `EMAIL_FROM = "CLARITY <noreply@contact.mindswitch.dk>"` is set in shared env (already pointed at the new sender). Once you verify the domain, sends will start working immediately on the next request — no redeploy needed.
- Env var: `ADMIN_NOTIFICATION_EMAIL = "clarity@mindswitch.dk"` is now explicitly set in shared env (was previously a hardcoded default).
- All three send-paths (`sendVerificationEmail`, `sendPasswordResetEmail`, `sendAdminNotification`) read the sender through one function, so this change covers every outgoing mail in the app.
