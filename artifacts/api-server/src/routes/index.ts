import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import quizRouter from "./quiz";
import resultsRouter from "./results";
import plansRouter from "./plans";
import paymentsRouter from "./payments";
import careersRouter from "./careers";
import pdfRouter from "./pdf";
import emailRouter from "./email";
import currencyRouter from "./currency";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(quizRouter);
router.use(resultsRouter);
router.use(plansRouter);
router.use(paymentsRouter);
router.use(careersRouter);
router.use(pdfRouter);
router.use(emailRouter);
router.use(currencyRouter);

export default router;
