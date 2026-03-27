import app from "./app";
import { seedAdmin } from "./seed-admin";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, async () => {
  console.log(`Server listening on port ${port}`);
  await seedAdmin();

  const stripeKey = process.env.STRIPE_SECRET_KEY ?? "";
  const stripePrefix = stripeKey.slice(0, 12);
  if (stripeKey.startsWith("sk_test_")) {
    console.log(`[Stripe] Startup check: TEST MODE ✓ (${stripePrefix}...)`);
  } else if (stripeKey.startsWith("sk_live_")) {
    console.error(`[Stripe] Startup check: LIVE MODE ⚠️ (${stripePrefix}...) — test cards will NOT work!`);
  } else {
    console.error(`[Stripe] Startup check: KEY MISSING or INVALID — billing will fail!`);
  }
});
