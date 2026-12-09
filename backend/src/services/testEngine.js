import { executeWorkflow } from "./workflowEngine.js";

const nodes = [
    {
        id: "node-2",
        type: "httpRequest",
        data: {
            url: "https://jsonplaceholder.typicode.com/posts",
            method: "GET"
        }
    },
    {
        id: "node-1",
        type: "manualTrigger",
        data: {}
    }
];

const edges = [
    {
        source: "node-1",
        target: "node-2"
    }
];

try {
    const results = await executeWorkflow(nodes, edges);

    console.log("Workflow completed successfully");

    console.log("Trigger output:", results[0].output);

    console.log(
        "HTTP Status:",
        results[1].output.status
    );

    console.log(
        "Total posts:",
        results[1].output.data.length
    );

    console.log(
        "First post:",
        results[1].output.data[0]
    );

} catch (error) {
    console.error("Execution failed:", error.message);
}