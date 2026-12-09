export const executeNode = async (node, input) => {

    switch (node.type) {

        case "manualTrigger":
            return {
                message: "Workflow started",
                timestamp: new Date().toISOString()
            };

        case "httpRequest": {
            const { url, method = "GET" } = node.data || {};

            // Only allow our test API for now
            if (
                url !== "https://jsonplaceholder.typicode.com/posts" ||
                method !== "GET"
            ) {
                throw new Error("Unsupported URL or HTTP method");
            }

            const response = await fetch(url, {
                method,
                signal: AbortSignal.timeout(10000),
                redirect: "error"
            });

            if (!response.ok) {
                throw new Error(
                    `HTTP request failed: ${response.status}`
                );
            }

            const data = await response.json();

            return {
                status: response.status,
                data
            };
        }

        default:
            throw new Error(
                `Unsupported node type: ${node.type}`
            );
    }
};