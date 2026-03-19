import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import contentRouter from "./content";
import filesRouter from "./files";
import generationsRouter from "./generations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(filesRouter);
router.use(contentRouter);
router.use(generationsRouter);

export default router;
