import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import projectsRouter from "./projects";
import projectSuggestRouter from "./project-suggest";
import contentRouter from "./content";
import filesRouter from "./files";
import generationsRouter from "./generations";
import promoRouter from "./promo";
import billingRouter from "./billing";
import accountRouter from "./account";
import brandIdentityRouter from "./brand-identity";
import transcribeRouter from "./transcribe";
import translateRouter from "./translate";
import featurePrioritiesRouter from "./feature-priorities";
import adminRouter from "./admin";

const router: IRouter = Router();

router.get("/", (_req, res) => {
  res
    .status(200)
    .set("Content-Type", "text/html; charset=utf-8")
    .set("Cache-Control", "no-store")
    .send(`<!doctype html>
<html lang="da">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Clarity API</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh;
      display: flex; align-items: center; justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(135deg, #f7f5f0 0%, #ffffff 100%);
      color: #15171c;
    }
    .card {
      max-width: 440px; padding: 32px 36px; border-radius: 16px;
      background: #ffffff; box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.06);
      border: 1px solid rgba(0,0,0,0.06);
    }
    h1 { margin: 0 0 8px; font-size: 22px; letter-spacing: -0.01em; }
    p { margin: 0 0 18px; color: #5b6473; line-height: 1.5; font-size: 14px; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; }
    a.btn {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 10px 16px; border-radius: 10px; font-weight: 600; font-size: 14px;
      text-decoration: none; transition: transform .05s ease, background .15s ease;
    }
    .primary { background: #4f6df5; color: white; }
    .primary:hover { background: #3f5be0; }
    .ghost { background: transparent; color: #4f6df5; border: 1px solid rgba(79,109,245,0.3); }
    .ghost:hover { background: rgba(79,109,245,0.05); }
    code { background: #f1eee5; padding: 2px 6px; border-radius: 4px; font-size: 12.5px; }
    .meta { margin-top: 18px; font-size: 12px; color: #8a91a0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Clarity API</h1>
    <p>Dette er API-serveren. Selve appen ligger på en anden adresse — vælg <strong>Clarity</strong> i preview-vælgeren ovenfor, eller klik nedenfor.</p>
    <div class="row">
      <a class="btn primary" href="/" target="_top">Åbn Clarity</a>
      <a class="btn ghost" href="/api/healthz" target="_top">Health check</a>
    </div>
    <div class="meta">Endpoints findes under <code>/api/*</code></div>
  </div>
</body>
</html>`);
});

router.use(healthRouter);
router.use(authRouter);
router.use(projectsRouter);
router.use(projectSuggestRouter);
router.use(filesRouter);
router.use(contentRouter);
router.use(generationsRouter);
router.use(promoRouter);
router.use(billingRouter);
router.use(accountRouter);
router.use(brandIdentityRouter);
router.use(transcribeRouter);
router.use(translateRouter);
router.use(featurePrioritiesRouter);
router.use(adminRouter);

export default router;
