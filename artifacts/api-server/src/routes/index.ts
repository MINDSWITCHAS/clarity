import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import projectsRouter from "./projects";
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

router.use(healthRouter);
router.use(authRouter);
router.use(projectsRouter);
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
