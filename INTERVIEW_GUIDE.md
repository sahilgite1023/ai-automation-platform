# Technical & Architecture Interview Guide — AetherFlow

This guide explains how every part of the **Agentic AI Automation Platform** works in plain, practical language so you can walk through the codebase and answer technical interview questions with confidence.

---

## 1. High-Level Architecture & Tech Choices

The platform separates concerns into three layers:
1. **React + React Flow Frontend (`frontend/src/`)**: A visual DAG editor where users drag nodes, wire condition branches, inspect execution traces, approve sensitive actions, and store encrypted credentials.
2. **Express REST API + Security Layer (`backend/src/`)**: Handles JWT authentication, RBAC, rate limiting, Helmet headers, CORS allowlisting, input validation, and ownership checks.
3. **Orchestration & AI Runtime (`backend/src/services/`)**:
   - **Topological DAG Engine (`workflowEngine.js`)** orders and executes nodes.
   - **Autonomous Agent (`agentService.js`)** runs bounded tool-calling loops with Google Gemini Interactions API.
   - **Tool Registry (`toolRegistry.js`)** defines safe and restricted tools in one central place.
   - **Approval Gate (`approvalService.js`)** pauses and resumes workflows safely.
   - **MCP Service (`mcpService.js`)** discovers and runs tools from Model Context Protocol servers.
   - **Queue & Scheduler (`queueService.js`, `schedulerService.js`)** runs background BullMQ jobs on Redis (with a sync fallback when Redis is absent) and cron triggers via `croner`.

### Why each technology was chosen
- **Node.js + Express**: Non-blocking I/O is ideal for orchestrating concurrent HTTP requests, Gemini API calls, and Redis queue jobs.
- **MongoDB + Mongoose**: Workflows are naturally nested JSON graphs (`nodes[]`, `edges[]`, arbitrary `node.data`), and execution logs contain varied per-node output payloads.
- **Google Gemini Interactions API (`@google/genai`)**: Provides native multi-turn `steps`, `function_call` / `function_result` turns, structured JSON schema output, and token `usage` metrics.
- **Redis + BullMQ**: Decouples long-running workflows from HTTP request timeouts and supports automatic exponential backoff retries.
- **React Flow (`@xyflow/react`)**: Industry-standard canvas library supporting custom nodes, multiple source handles (`true`/`false`), minimap, zoom/pan, and multi-select.

---

## 2. Core Computer Science Concepts in This Project

### Directed Acyclic Graphs (DAGs) & Topological Sorting
A workflow is modeled as a **Directed Graph** $G = (V, E)$ where nodes are vertices and connections are directed edges. To run nodes in dependency order without infinite loops, it must be a **DAG** (no cycles).

In `workflowEngine.js` (`getExecutionOrder`):
1. Compute `indegree` (number of incoming edges) for every node.
2. Push nodes with `indegree === 0` (root triggers) into a queue.
3. Pop a node, append it to `executionOrder`, and decrement the `indegree` of all its neighbors. Any neighbor reaching `0` enters the queue.
4. **Cycle Detection**: If `executionOrder.length !== nodes.length`, at least one cycle prevented nodes from reaching `indegree === 0` — we immediately throw `'Workflow contains a circular dependency'`.

### Conditional Branching & Skipped Node Tracking
A `condition` node evaluates a field from the previous node's output using 7 operators (`equals`, `not_equals`, `gt`, `lt`, `contains`, `exists`, `boolean`) and outputs `{ matched: true | false }`.
- Downstream edges specify `sourceHandle: 'true'` or `'false'`.
- When the engine reaches a downstream node whose parent edge's `sourceHandle` doesn't match `String(parent.output.matched)`, that node is marked `status: 'skipped'` and recorded in `results` so downstream children also skip cleanly.

---

## 3. Gemini Function Calling & Autonomous Agent Loop

In `agentService.js` (`runAgent`):
1. **Pre-flight Validation**: Before instantiating `GoogleGenAI`, `validateAllowedTools()` checks that `allowedTools` is a non-empty array of known tools and contains NO restricted tools (like `prepare_telegram_message`) unless explicit human approval mode is enabled. Duplicate tools are deduplicated.
2. **Prompt-Injection Defense**: Upstream node data is serialized inside `<workflow_data>...</workflow_data>` with a `system_instruction` telling Gemini to treat it strictly as untrusted data.
3. **Bounded Loop**:
   - `MAX_ITERATIONS` (default 5, capped at 10)
   - `MAX_TOOL_CALLS` (default 10, capped at 25)
   - `timeoutMs` (default 30s, capped at 90s)
   - Transient Gemini errors (HTTP 429, 5xx) use bounded exponential backoff retries.
4. **Tracing & Tokens**: Every hop appends `{ iteration, durationMs, action, usage }` to `trace` and sums `total_input_tokens`, `total_output_tokens`, and `total_tokens`.

---

## 4. Human-in-the-Loop (HITL) Approval Security

When a workflow hits a `humanApproval` node or an approval-gated agent action:
1. `executionService.js` persists an `ApprovalRequest` (`status: 'pending'`, `expiresAt`, exact `payload` snapshot) and saves the execution with `status: 'waiting_approval'` and `nodeStates` (serialized completed node outputs).
2. **How duplicate approvals are prevented**: `approveRequest()` uses MongoDB's atomic `ApprovalRequest.findOneAndUpdate({ _id, owner, status: 'pending', expiresAt: { $gt: now } }, { $set: { status: 'approved' } })`. Two simultaneous clicks cannot both match `status: 'pending'`.
3. **How AI self-approval is prevented**: `approveRequest` checks `actorType === 'user'` and routes are strictly protected by user JWT (`protect` middleware) + `owner: req.user._id`.

---

## 5. Security Architecture

- **SSRF Protection (`urlSecurity.js`)**: Validates protocol (`http`/`https` only), blocks embedded credentials, blocks `localhost`/`metadata.google.internal`, resolves DNS (`dns.lookup({ all: true })`) and rejects private IPv4/IPv6 ranges (`10.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`), disables HTTP redirects (`redirect: 'error'`), and caps response size (512 KB).
- **Encrypted Credentials (`encryption.js`)**: Uses Node `crypto` AES-256-GCM with random 12-byte IVs and authentication tags. `encryptedData`, `iv`, and `authTag` have `select: false` in Mongoose so APIs only return `maskedPreview`.
- **MCP Governance (`mcpService.js`)**: Uses the official `@modelcontextprotocol/sdk`. Never executes arbitrary shell commands (`stdio` disabled). Enforces per-server `allowedTools` whitelists and logs every call.

---

## 6. Important Code Files Map

- `backend/src/tools/toolRegistry.js` — Extensible tool definitions, handlers, and `validateAllowedTools`
- `backend/src/services/agentService.js` — Autonomous agent loop, retries, tracing, memory
- `backend/src/services/workflowEngine.js` — Kahn topological sort, branching, retries, suspension
- `backend/src/services/nodeExecutor.js` — All 13 node execution implementations
- `backend/src/services/executionService.js` — Execution lifecycle, HITL pause/resume, sub-workflows
- `backend/src/services/approvalService.js` — Atomic approval/rejection & audit trail
- `backend/src/services/mcpService.js` — Official MCP SDK client + demo server bridge
- `backend/src/services/queueService.js` — BullMQ + Redis worker with sync fallback
- `frontend/src/pages/WorkflowBuilderPage.jsx` — React Flow visual editor

---

## 7. Common Technical Interview Questions & Answers

**Q1: How did you debug and fix the dynamic tool permission bypass?**
> During testing, `PUT /api/workflows/:id` returned HTTP 200 for `allowedTools: ['prepare_telegram_message']` because `updateWorkflow` only checked that `nodes` was an array and left `node.data` unvalidated. Furthermore, if that node sat behind a false `condition` branch, `executeWorkflow` skipped it and also returned 200. I centralized tool metadata and `validateAllowedTools()` in `toolRegistry.js` and enforced it at three layers: (1) on `POST/PUT` workflow save, (2) during `workflowEngine` pre-flight validation before any node runs, and (3) inside `runAgent()` before Gemini is initialized.

**Q2: How do you prevent an autonomous agent from looping forever or running up API bills?**
> Every agent node runs inside server-clamped bounds: `maxIterations` (max 10), `maxToolCalls` (max 25), and `timeoutMs` (max 90s), plus tool output size truncation (25 KB) and transient-only retry limits.

**Q3: What happens if Redis goes down in development vs. production?**
> `queueService.js` attempts a fast Redis ping at startup. If Redis is available, workflows enqueue onto BullMQ (`mode: "bullmq_redis"`) with 3 exponential retries. If Redis is unavailable, it logs a clear notice and falls back to synchronous execution (`mode: "sync_fallback"`), exposed transparently via `/api/health`.

**Q4: How do you guarantee a Human Approval action cannot be executed twice if two requests race?**
> We use a single atomic MongoDB `findOneAndUpdate` matching `{ _id, owner, status: 'pending', expiresAt: { $gt: now } }` to transition `pending -> approved`. Only one concurrent request can match and acquire the transition; the second receives HTTP 409 Conflict.

**Q5: How do you stop SSRF attacks when users configure custom URLs in HTTP Request nodes?**
> `safeFetch` in `urlSecurity.js` parses the URL, restricts protocols to HTTP/HTTPS, resolves all DNS A/AAAA records, rejects any loopback/private/link-local/cloud-metadata IP (including IPv4-mapped IPv6), sets `redirect: 'error'` so 302 redirects cannot bypass the check, and streams the body with a 512 KB byte cap.
