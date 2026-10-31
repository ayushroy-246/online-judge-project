
import express from "express";
import { createProblem, getAllProblems, getProblemByNumber } from "../controllers/problem.controller.js";

const router = express.Router();

router.post("/", createProblem);
router.get("/", getAllProblems);
router.get("/:problemNumber", getProblemByNumber);

export default router;
