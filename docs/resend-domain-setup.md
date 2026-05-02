# Resend domain & sender setup — operations doc

This is the manual half of the Resend domain setup work for CLARITY. The code side is done: `EMAIL_FROM` is a single source of truth for outgoing mail, with no insecure fallback to the shared Resend test address (`onboarding@resend.dev`). The remaining work lives in the **Resend dashboard** and your **DNS provider**.

The chosen sender is **`noreply@contact.mindswitch.dk`** (a subdomain of `mindswitch.dk`). Using a `contact.` subdomain is the recommended pattern: it isolates transactional email reputation from your main `mindswitch.dk` mailbox and keeps the new DNS records on a clean subdomain so they cannot collide with anything already on the apex.

The full env value is:

```
EMAIL_FROM = "CLARITY <noreply@contact.mindswitch.dk>"
```

This is already set in `[userenv.shared]` in `.replit`.

---

## Part A — Add the domain in Resend

1. Open https://resend.com/domains and sign in with the account that owns `RESEND_API_KEY`.
2. Click **Add Domain**.
3. Enter exactly: `contact.mindswitch.dk` (the subdomain — not the apex `mindswitch.dk`).
4. Pick the AWS region closest to your users — for Danish users, **`eu-west-1`** (Ireland) is the right pick.
5. Click **Add**. Resend will display the four DNS records you need to add. Keep that page open.

---

## Part B — The four exact DNS records

Resend always issues **four records** for a subdomain in this exact pattern. Three of them are deterministic (you can add them right now from this doc and they will match what Resend shows). The fourth — the DKIM public key — is generated per-domain and you must copy it from the Resend page when prompted.

> **Note on host/name format**: Some DNS providers (e.g. Cloudflare) want you to enter the **full** host (`send.contact.mindswitch.dk`). Others (e.g. older cPanel) want only the **prefix relative to the apex zone** (`send.contact`). The "Host (full)" column below is the fully-qualified form; the "Host (prefix only)" column is what you paste if your provider only accepts the prefix relative to `mindswitch.dk`. Use whichever format your provider expects.

### Record 1 — MX (bounce + feedback loop)

| Field        | Exact value                                 |
|--------------|---------------------------------------------|
| Type         | `MX`                                        |
| Host (full)  | `send.contact.mindswitch.dk`                |
| Host (prefix only) | `send.contact`                        |
| Priority     | `10`                                        |
| Value/Target | `feedback-smtp.eu-west-1.amazonses.com`     |
| TTL          | `Auto` or `3600`                            |

> If you picked a different Resend region in Part A step 4, change `eu-west-1` accordingly (e.g. `us-east-1`).

### Record 2 — TXT (SPF — authorizes Resend to send for the subdomain)

| Field        | Exact value                                 |
|--------------|---------------------------------------------|
| Type         | `TXT`                                       |
| Host (full)  | `send.contact.mindswitch.dk`                |
| Host (prefix only) | `send.contact`                        |
| Value        | `v=spf1 include:amazonses.com ~all`         |
| TTL          | `Auto` or `3600`                            |

> Yes, this TXT shares the same host as the MX record above. That is correct — different record types coexist on the same host.

### Record 3 — TXT (DKIM — copy the value from Resend)

| Field        | Value to use                                |
|--------------|---------------------------------------------|
| Type         | `TXT`                                       |
| Host (full)  | `resend._domainkey.contact.mindswitch.dk`   |
| Host (prefix only) | `resend._domainkey.contact`           |
| Value        | **Copy from the Resend dashboard.** Starts with `p=` and is ~370+ characters of base64. |
| TTL          | `Auto` or `3600`                            |

> This is the only field that requires copy-paste from the Resend dashboard. The host is deterministic (Resend always uses the selector `resend`); only the public key bytes are unique to your domain. Most DNS providers handle the long value automatically; if yours rejects it for length, paste it as one continuous string — it is auto-split into 255-char chunks by the DNS layer.

### Record 4 — TXT (DMARC — receiver policy for failed SPF/DKIM)

| Field        | Exact value                                 |
|--------------|---------------------------------------------|
| Type         | `TXT`                                       |
| Host (full)  | `_dmarc.contact.mindswitch.dk`              |
| Host (prefix only) | `_dmarc.contact`                      |
| Value        | `v=DMARC1; p=none;`                         |
| TTL          | `Auto` or `3600`                            |

> `p=none` is Resend's recommended starting policy: it asks receivers to honor SPF/DKIM but takes no action on failures. Once you have a few weeks of clean delivery you can tighten to `p=quarantine` and eventually `p=reject`.
>
> If you already have a DMARC record at `_dmarc.mindswitch.dk` for the apex, you do **not** need to duplicate it for the subdomain — DMARC inherits down. But adding the explicit subdomain record is harmless and clearer.

---

## Part C — Verify in Resend

1. Back on the Resend domain page for `contact.mindswitch.dk`, click **Verify**.
2. Wait. DNS propagation usually takes a few minutes but can take up to 24 hours. Refresh and click Verify again every 5–10 minutes.
3. Each of the four records will go from "Not Started" → "Pending" → "Verified" (green check). All four must turn green.

---

## Part D — Tell us when it's verified

Once Resend shows the domain as **Verified**, reply with "Resend domain verified" along with a throwaway email address you control (e.g. `your+test@gmail.com`). We will:

1. Trigger one verification email through `/api/auth/signup` against that throwaway and confirm Resend accepts the message (returns a Resend message ID, no `validation_error`).
2. Trigger one admin notification through the same signup and confirm it lands in `clarity@mindswitch.dk` from `noreply@contact.mindswitch.dk`.
3. Mark the task fully complete.

Until then, the test sends already performed (see verification evidence in `.local/tasks/task-105.md`) confirm Resend is **accepting** sends with the new sender — no `validation_error` was returned, which would have happened if the domain were not yet added in Resend.

---

## Part E — Optional: change the admin inbox

The admin notification target (`ADMIN_NOTIFICATION_EMAIL`) is set explicitly to `clarity@mindswitch.dk` in shared env. If you want admin notifications going somewhere else (a personal email, a Slack-to-email bridge, a shared inbox), tell us the new address and we will update it.

If `ADMIN_NOTIFICATION_EMAIL` is ever cleared, the server will continue to start (admin notifications are a non-critical signal), but each admin send will be skipped with a clear log line. Only `EMAIL_FROM` is hard-required at startup, because user-facing flows (signup verification, password reset) cannot succeed without it.

---

## What is already done in code (no action needed from you)

- `artifacts/api-server/src/lib/email.ts` no longer falls back to `onboarding@resend.dev`. In production it refuses to start if `EMAIL_FROM` is missing or blank.
- `EMAIL_FROM` and `ADMIN_NOTIFICATION_EMAIL` are set in `[userenv.shared]` in `.replit`.
- All three send paths (`sendVerificationEmail`, `sendPasswordResetEmail`, `sendAdminNotification`) read sender and admin recipient through one helper each, so this change covers every outgoing mail in the app.
