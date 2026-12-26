
import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";

const COMPILER_PATH = "C:\\MinGW\\bin\\g++.exe";

const compileCode = async (sourceCode, submissionId) => {
    const submissionDir = path.join(
        process.cwd(),
        "temp",
        submissionId
    );

    await fs.mkdir(submissionDir, { recursive: true });

    const sourceFile = path.join(submissionDir, "main.cpp");
    const executableFile = path.join(submissionDir, "main.exe");

    await fs.writeFile(sourceFile, sourceCode);

    return new Promise((resolve) => {
        const compiler = spawn(COMPILER_PATH, [
            sourceFile,
            "-o",
            executableFile
        ]);

        let compileErrors = "";

        compiler.stderr.on("data", (data) => {
            compileErrors += data.toString();
        });

        compiler.on("error", (error) => {
            resolve({
                success: false,
                error: error.message
            });
        });

        compiler.on("close", (code) => {
            if (code === 0) {
                resolve({
                    success: true,
                    executableFile,
                    submissionDir
                });
            } else {
                resolve({
                    success: false,
                    error: compileErrors || "Compilation failed."
                });
            }
        });
    });
};



const executeCode = async (
    executableFile,
    submissionDir,
    input,
    timeLimitMs = 5000
) => {
    return new Promise((resolve) => {
        const program = spawn(executableFile, [], {
            cwd: submissionDir,
            windowsHide: true
        });

        let stdout = "";
        let stderr = "";
        let timedOut = false;

        const timer = setTimeout(() => {
            timedOut = true;
            program.kill();
        }, timeLimitMs);

        program.stdout.on("data", (data) => {
            stdout += data.toString();
        });

        program.stderr.on("data", (data) => {
            stderr += data.toString();
        });

        program.stdin.write(input);
        program.stdin.end();

        program.on("error", (error) => {
            clearTimeout(timer);

            resolve({
                success: false,
                error: error.message
            });
        });

        program.on("close", async (code) => {
            clearTimeout(timer);

            const outputFile = path.join(
                submissionDir,
                "output.txt"
            );

            try {
                await fs.writeFile(outputFile, stdout);

                if (timedOut) {
                    resolve({
                        success: false,
                        error: "Time Limit Exceeded"
                    });
                } else if (code !== 0) {
                    resolve({
                        success: false,
                        error: stderr || "Runtime Error",
                        output: stdout
                    });
                } else {
                    resolve({
                        success: true,
                        output: stdout,
                        outputFile
                    });
                }
            } catch (error) {
                resolve({
                    success: false,
                    error: error.message
                });
            }
        });
    });
};


export { compileCode, executeCode };