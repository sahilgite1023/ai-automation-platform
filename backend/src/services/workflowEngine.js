import { executeNode } from "./nodeExecutor.js";
export const getExecutionOrder = (nodes, edges) => {

    const adjacencyList = new Map();
    const indegree = new Map();

    // Initialize all nodes
    for (const node of nodes) {
        adjacencyList.set(node.id, []);
        indegree.set(node.id, 0);
    }

    // Build graph connections
    for (const edge of edges) {

        if (
            !adjacencyList.has(edge.source) ||
            !adjacencyList.has(edge.target)
        ) {
            throw new Error("Invalid edge connection");
        }

        adjacencyList.get(edge.source).push(edge.target);

        indegree.set(
            edge.target,
            indegree.get(edge.target) + 1
        );
    }

    // Find nodes with no incoming connections
    const queue = [];

    for (const [nodeId, degree] of indegree) {
        if (degree === 0) {
            queue.push(nodeId);
        }
    }

    const executionOrder = [];

    // Process nodes in dependency order
    while (queue.length > 0) {

        const currentNode = queue.shift();

        executionOrder.push(currentNode);

        for (const nextNode of adjacencyList.get(currentNode)) {

            indegree.set(
                nextNode,
                indegree.get(nextNode) - 1
            );

            if (indegree.get(nextNode) === 0) {
                queue.push(nextNode);
            }
        }
    }

    // Detect circular dependencies
    if (executionOrder.length !== nodes.length) {
        throw new Error("Workflow contains a circular dependency");
    }

    return executionOrder;
};

export const executeWorkflow = async (nodes, edges) => {

    const executionOrder = getExecutionOrder(nodes, edges);

    const nodeMap = new Map();

    for (const node of nodes) {
        nodeMap.set(node.id, node);
    }

    // Validate our simple sequential workflow
    if (
        nodes.length === 0 ||
        nodeMap.size !== nodes.length ||
        nodeMap.get(executionOrder[0])?.type !== "manualTrigger" ||
        nodes.filter(node => node.type === "manualTrigger").length !== 1 ||
        edges.length !== nodes.length - 1
    ) {
        throw new Error("Invalid sequential workflow");
    }

    for (let i = 1; i < executionOrder.length; i++) {
        const connected = edges.some(edge =>
            edge.source === executionOrder[i - 1] &&
            edge.target === executionOrder[i]
        );

        if (!connected) {
            throw new Error("Disconnected or branching workflow");
        }
    }

    for (const node of nodes) {
        if (!["manualTrigger", "httpRequest"].includes(node.type)) {
            throw new Error(`Unsupported node type: ${node.type}`);
        }
    }

    const results = [];

    let input = null;

    for (const nodeId of executionOrder) {

        const node = nodeMap.get(nodeId);

        console.log(`Executing node: ${node.type}`);

        const output = await executeNode(node, input);

        results.push({
            nodeId: node.id,
            type: node.type,
            output
        });

        input = output;
    }

    return results;
};