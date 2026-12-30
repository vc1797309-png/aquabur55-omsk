import { Router, type IRouter } from "express";
import aquaburLeadsRouter from "./aquabur-leads";
import healthRouter from "./health";
import leadsRouter from "./leads";

const router: IRouter = Router();

router.use(healthRouter);
router.use(leadsRouter);
router.use(aquaburLeadsRouter);

export default router;
