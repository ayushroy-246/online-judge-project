import mongoose from "mongoose";
import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

import Submission from "../models/submission.model.js";
import Problem from "../models/problem.model.js";

import {
    compileCode,
    executeCode
} from "../services/codeExecution.service.js";

const createSubmission = async (req, res) => {
    let submission = null;

    const submissionId = randomUUID();

    const submissionDir = path.join(
        process.cwd(),
        "temp",
        submissionId
    );

    try {
        const { problemId, language, sourceCode } = req.body;

        // Validate input
        if (!problemId || !language || !sourceCode?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Problem ID, language and source code are required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(problemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid problem ID."
            });
        }

        // Initially, support only C++
        if (language !== "cpp") {
            return res.status(400).json({
                success: false,
                message: "Currently, only C++ submissions are supported."
            });
        }

        // Check whether the problem exists
        const problem = await Problem.findById(problemId);

        if (!problem) {
            return res.status(404).json({
                success: false,
                message: "Problem not found."
            });
        }

        // Create submission record
        submission = await Submission.create({
            userId: req.user._id,
            problemId,
            language,
            verdict: "Pending"
        });

        // Compile submitted code
        const compilation = await compileCode(
            sourceCode,
            submissionId
        );

        if (!compilation.success) {
            submission.verdict = "CE";
            submission.errorMessage = compilation.error;

            await submission.save();

            return res.status(200).json({
                success: true,
                message: "Compilation failed.",
                submission
            });
        }

        // Execute compiled program
        const startTime = Date.now();

        const execution = await executeCode(
            compilation.executableFile,
            compilation.submissionDir
        );

        const executionTimeMs = Date.now() - startTime;

        submission.executionTimeMs = executionTimeMs;

        if (!execution.success) {
            submission.verdict =
                execution.error === "Time Limit Exceeded" ? "TLE" : "RE";

            submission.errorMessage = execution.error;

            await submission.save();

            return res.status(200).json({
                success: true,
                message: "Execution failed.",
                submission
            });
        }

        // Execution successful, but test cases are not implemented yet
        await submission.save();

        return res.status(200).json({
            success: true,
            message: "Code compiled and executed successfully.",
            output: execution.output,
            submission
        });

    } catch (error) {
        console.error("Submission Error:", error);

        if (submission) {
            submission.errorMessage = "Internal server error.";
            await submission.save().catch(() => {});
        }

        return res.status(500).json({
            success: false,
            message: "Something went wrong while processing the submission."
        });

    } finally {
        // Delete temporary source code and executable files
        await fs.rm(submissionDir, {
            recursive: true,
            force: true
        }).catch((error) => {
            console.error("Temporary file cleanup failed:", error);
        });
    }
};

export { createSubmission };
