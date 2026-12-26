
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


// Normalize output before comparison
const normalizeOutput = (output) => {
    return output.trim().split(/\s+/).join(" ");
};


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

        // Read test-case files
        const testCaseDir = path.join(
            process.cwd(),
            "testcases",
            `P${problem.problemNumber}`
        );

        const inputFile = path.join(testCaseDir, "input.txt");
        const outputFile = path.join(testCaseDir, "output.txt");

        const input = await fs.readFile(inputFile, "utf-8");
        const expectedOutput = await fs.readFile(outputFile, "utf-8");

        if (!input.trim() || !expectedOutput.trim()) {
            return res.status(500).json({
                success: false,
                message: "Test-case files are empty."
            });
        }

        // For our initial problem format, the first input value is T
        const totalTestCases = Number(input.trim().split(/\s+/)[0]);

        if (
            !Number.isInteger(totalTestCases) ||
            totalTestCases <= 0
        ) {
            return res.status(500).json({
                success: false,
                message: "Invalid test-case input format."
            });
        }

        // Create submission record
        submission = await Submission.create({
            userId: req.user._id,
            problemId,
            language,
            verdict: "Pending",
            totalTestCases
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

        // Execute program with all test cases
        const startTime = Date.now();

        const execution = await executeCode(
            compilation.executableFile,
            compilation.submissionDir,
            input,
            problem.timeLimitMs
        );

        const executionTimeMs = Date.now() - startTime;

        submission.executionTimeMs = executionTimeMs;

        // Handle execution errors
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

        // Compare actual output with expected output
        const actualOutput = normalizeOutput(execution.output);
        const correctOutput = normalizeOutput(expectedOutput);

        if (actualOutput === correctOutput) {
            submission.verdict = "AC";
            submission.passedTestCases = totalTestCases;
        } else {
            submission.verdict = "WA";
            submission.passedTestCases = 0;
        }

        await submission.save();

        return res.status(200).json({
            success: true,
            message: submission.verdict === "AC"
                ? "All test cases passed."
                : "Wrong Answer.",
            submission,
            output: execution.output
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
