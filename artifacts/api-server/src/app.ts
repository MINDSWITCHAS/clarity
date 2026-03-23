import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import router from "./routes";
import stripeWebhookRouter from "./routes/stripe-webhook";

const app: Express = express();

app.use(cors({
  credentials: true,
  origin: true,
}));

// Stripe webhook MUST receive raw body before express.json() parses it
app.use(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  (req: Request, _res: Response, next: NextFunction) => {
    // Make raw body available as Buffer on the request
    (req as Request & { rawBody: Buffer }).rawBody = req.body as Buffer;
    next();
  },
  stripeWebhookRouter
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

app.use("/api", router);

export default app;
