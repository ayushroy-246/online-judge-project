
import Problem from "../models/problem.model.js";
import Counter from "../models/counter.model.js";

const createProblem = async (req, res) => {
  try {
    const {
      title,
      statement,
      inputFormat,
      outputFormat,
      constraints,
      tags,
      difficulty,
      timeLimitMs,
      memoryLimitMb,
    } = req.body;

    // Check required fields
    if (
      !title?.trim() ||
      !statement?.trim() ||
      !inputFormat?.trim() ||
      !outputFormat?.trim() ||
      !constraints?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required problem fields.",
      });
    }

    // Atomically increment the problem counter
    const counter = await Counter.findByIdAndUpdate(
      "problemNumber",
      { $inc: { sequenceValue: 1 } },
      { new: true, upsert: true }
    );

    // Create and save the problem
    const problem = await Problem.create({
      problemNumber: counter.sequenceValue,
      title,
      statement,
      inputFormat,
      outputFormat,
      constraints,
      tags,
      difficulty,
      timeLimitMs,
      memoryLimitMb,
      createdBy: req.user?._id,
    });

    return res.status(201).json({
      success: true,
      message: "Problem created successfully.",
      problem,
    });
  } catch (error) {
    console.error("Create problem error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create problem.",
    });
  }
};


const getAllProblems = async (req, res) => {
  try {
    const problems = await Problem.find()
      .select("problemNumber title difficulty tags")
      .sort({ problemNumber: 1 });

    return res.status(200).json({
      success: true,
      count: problems.length,
      problems,
    });
  } catch (error) {
    console.error("Get all problems error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch problems.",
    });
  }
};

const getProblemByNumber = async (req, res) => {
  try {
    const problemNumber = Number(req.params.problemNumber);

    if (!Number.isInteger(problemNumber) || problemNumber <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid problem number.",
      });
    }

    const problem = await Problem.findOne({ problemNumber });

    if (!problem) {
      return res.status(404).json({
        success: false,
        message: "Problem not found.",
      });
    }

    return res.status(200).json({
      success: true,
      problem,
    });
  } catch (error) {
    console.error("Get problem error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch problem.",
    });
  }
};



export { createProblem, getAllProblems, getProblemByNumber };
