import { randomUUID } from "crypto";

import {
    compileCode,
    executeCode
} from "./src/services/codeExecution.service.js";

const sourceCode = `
#include <iostream>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;

    cout << a + b;
    return 0;
}
`;

const input = "10 20";

const submissionId = randomUUID();

const test = async () => {
    const compilation = await compileCode(sourceCode, submissionId);

    if (!compilation.success) {
        console.log("Compilation Failed:");
        console.log(compilation.error);
        return;
    }

    console.log("Compilation Successful!");

    const execution = await executeCode(
        compilation.executableFile,
        compilation.submissionDir,
        input
    );

    if (!execution.success) {
        console.log("Execution Failed:");
        console.log(execution.error);
        return;
    }

    console.log("Execution Successful!");
    console.log("Program Output:", execution.output);
};

test();