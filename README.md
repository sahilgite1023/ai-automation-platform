# AetherFlow — Agentic AI Automation Platform

A full-stack, n8n-inspired workflow orchestration and autonomous AI agent platform built with **Node.js, Express, MongoDB, Google Gemini Interactions API, Model Context Protocol (MCP), BullMQ/Redis, and React Flow**.

---

## Features

- **Visual DAG Workflow Builder**: Drag-and-drop infinite canvas (`@xyflow/react`), zoom/pan, minimap, undo/redo, topological auto-layout, multi-select, live validation, condition true/false branching, and collapsible execution trace inspector.
- **13 Workflow Node Types**:
  - **Triggers**: `manualTrigger`, `scheduleTrigger` (cron + timezone), `webhookTrigger`
  - **AI & Agents**: `aiAgent` (text & structured JSON schema), `autonomousAgent` (multi-step tool loop, limits, retries, tracing, token tracking, persistent memory)
  - **Logic & Data**: `condition` (7 operators), `dataTransform`, `filter`, `delay`
  - **Integrations & Governance**: `httpRequest` (SSRF-guarded), `mcpTool`, `humanApproval`, `telegram`
- **Autonomous AI Agent Governance**:
  - Strict pre-execution tool allowlist validation (restricted/unknown/empty arrays rejected before Gemini is called)
  - Server-bounded `maxIterations`, `maxToolCalls`, and `timeoutMs`
  - Prompt-injection delimiters (`<workflow_data>`)
  - Per-hop execution tracing, token usage aggregation, and controlled retries on transient failures
- **Persistent Human-in-the-Loop (HITL) Approvals**:
  - Workflows and sensitive agent actions suspend into persistent `ApprovalRequest` records
  - Atomic state transitions prevent duplicate execution and block AI self-approval
  - Expiration enforcement, exact payload review, and audit logs
- **Model Context Protocol (MCP)**:
  - Built with `@modelcontextprotocol/sdk`
  - Built-in local demonstration MCP server (`InMemoryTransport`) plus trusted HTTP MCP servers
  - Tool schema discovery, per-server `allowedTools` whitelists, and execution logs
- **Background Queues & Scheduling**:
  - Redis + BullMQ workers with bounded retries and duplicate prevention
  - Automatic synchronous fallback mode when Redis is unavailable locally
  - Timezone-aware cron scheduling via `croner`
- **Security & Encrypted Credentials**:
  - AES-256-GCM encrypted user credential vault (Telegram, Gemini, HTTP headers) with masked previews
  - JWT authentication, RBAC (`user` / `admin`), Helmet headers, restricted CORS, and rate limiting
  - SSRF protection blocking private/loopback/link-local/metadata IPs and redirects

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | JavaScript (ESM), Node.js 22, Express 5, Mongoose 9, MongoDB |
| **AI & MCP** | `@google/genai` (Interactions API), `@modelcontextprotocol/sdk` |
| **Queues & Cron** | Redis, BullMQ, `ioredis`, `croner` |
| **Security** | JWT, `bcryptjs`, Node `crypto` (AES-256-GCM), `helmet`, `express-rate-limit`, `cors` |
| **Frontend** | React 19, Vite 6, Tailwind CSS 3, `@xyflow/react`, TanStack Query, Zustand, Axios, Recharts, Lucide React, Framer Motion |

---

## System Architecture

```mermaid
flowchart TD
    UI[React + React Flow Builder] -->|JWT + HTTPS| API[Express API + Security Middleware]
    API --> VAL[DAG & Tool Permission Validator]
    VAL --> DISP{Queue Mode?}
    DISP -->|Redis Ready| BULL[BullMQ Queue & Worker]
    DISP -->|Redis Unavailable| SYNC[Sync Fallback Runner]
    BULL --> ENG[Topological DAG Engine]
    SYNC --> ENG
    ENG --> NODES[Node Executors]
    NODES --> GEM[Gemini Autonomous Agent]
    NODES --> MCP[MCP Client SDK]
    NODES --> HITL[Approval Gate - MongoDB]
    NODES --> VAULT[AES-256-GCM Credentials Vault]
    API --> DB[(MongoDB)]
    BULL --> REDIS[(Redis)]
```

### Workflow Execution Lifecycle

```mermaid
sequenceDiagram
    participant U as User / Trigger
    participant API as Express Controller
    participant ENG as Workflow Engine
    participant DB as MongoDB
    U->>API: POST /api/workflows/:id/execute
    API->>ENG: Pre-flight DAG + Tool Allowlist Check
    ENG->>ENG: Topological Sort (Kahn's Algorithm)
    loop For each node in topological order
        ENG->>ENG: Check parent branch & cancellation
        alt Human Approval Node / Sensitive Action
            ENG->>DB: Save ApprovalRequest (pending) + Execution (waiting_approval)
            ENG-->>U: Return 200 (waiting_approval)
        else Standard Node
            ENG->>ENG: Execute node with retry policy
        end
    end
    U->>API: POST /api/approvals/:id/approve
    API->>DB: Atomic pending -> approved lock
    API->>ENG: Resume from pausedNodeId
    ENG->>DB: Save final results & duration
```

### Autonomous Agent Loop

```mermaid
flowchart LR
    P[Prompt + Context] --> V[Validate Allowed Tools BEFORE Gemini]
    V --> G[Gemini interactions.create]
    G --> FC{Function Calls?}
    FC -->|No| OUT[Return Text + Trace + Token Usage]
    FC -->|Yes| LIM{Within Iteration & Call Limits?}
    LIM -->|No| ERR[Stop with Limit Error]
    LIM -->|Yes| GATE{Requires Human Approval?}
    GATE -->|Yes| PAUSE[Suspend for ApprovalRequest]
    GATE -->|No| EXEC[Execute Tool + Append Result]
    EXEC --> G
```

---

## Database Schema Overview

- **User**: `name`, `email` (unique), `password` (`select: false`), `role` (`user | admin`)
- **Workflow**: `name`, `description`, `owner` (indexed), `nodes[]`, `edges[]`, `isActive`, `schedule` (`enabled`, `cronExpression`, `timezone`, `lastRunAt`, `nextRunAt`), `webhookToken` (`select: false`), `tags[]`
- **Execution**: `workflow`, `owner`, `status` (`queued | running | waiting_approval | success | failed | cancelled`), `triggerType`, `executionMode`, `results[]` (node status, duration, output, error), `progress`, `nodeStates` (`select: false`), `pausedNodeId`, `approvalRequest`, `tokenUsage`, `duration`
- **ApprovalRequest**: `owner`, `workflow`, `execution`, `nodeId`, `title`, `actionType`, `requestedBy`, `payload`, `status` (`pending | approved | rejected | expired | executed`), `expiresAt`, `auditLog[]`
- **Credential**: `owner`, `name`, `provider`, `encryptedData` (`select: false`), `iv` (`select: false`), `authTag` (`select: false`), `maskedPreview`
- **McpServer**: `owner`, `name`, `transport` (`builtin_demo | http_sse`), `endpointUrl`, `allowedTools[]`, `trusted`, `status`, `discoveredTools[]`, `executionLogs[]`
- **AgentMemory**: `owner`, `workflow`, `memoryKey`, `entries[]`

---

## Core API Endpoints

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password`, `GET /api/auth/admin`
- **Workflows**: `GET /api/workflows`, `POST /api/workflows`, `GET /api/workflows/:id`, `PUT /api/workflows/:id`, `PATCH /api/workflows/:id/toggle`, `POST /api/workflows/:id/duplicate`, `POST /api/workflows/:id/validate`, `DELETE /api/workflows/:id`, `POST /api/workflows/:id/execute`, `GET /api/workflows/:id/executions`
- **Executions**: `GET /api/executions`, `GET /api/executions/stats`, `GET /api/executions/:id`, `POST /api/executions/:id/cancel`, `POST /api/executions/:id/retry`
- **Approvals**: `GET /api/approvals`, `GET /api/approvals/:id`, `POST /api/approvals/:id/approve`, `POST /api/approvals/:id/reject`
- **Credentials**: `GET /api/credentials`, `POST /api/credentials`, `DELETE /api/credentials/:id`
- **MCP**: `GET /api/mcp/servers`, `POST /api/mcp/servers`, `POST /api/mcp/servers/:id/connect`, `POST /api/mcp/servers/:id/disconnect`, `PUT /api/mcp/servers/:id/permissions`, `POST /api/mcp/servers/:id/invoke`, `DELETE /api/mcp/servers/:id`
- **System & Webhooks**: `GET /api/health`, `GET /api/tools`, `GET /api/integrations/status`, `GET /api/queue/status`, `POST /api/webhooks/:workflowId/:token`

---

## Local Installation & Running

### 1. Environment Configuration
Copy the example environment files and populate your keys:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 2. Install & Run Locally (without Docker)

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend (in another terminal)
cd frontend
npm install
npm run dev
```

Note: If Redis is not running locally, the backend automatically starts in synchronous fallback mode (`mode: "sync_fallback"` reported at `/api/health`).

### 3. Docker Compose Setup (MongoDB + Redis + Backend + Frontend)

```bash
docker compose up --build
```

- Frontend UI: `http://localhost`
- Backend API: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

---

## Automated Testing

Run the backend automated test suite (uses Node's built-in test runner and mocks external Gemini/Telegram/DB calls so no external keys are required):

```bash
cd backend
npm test
```

Verify the frontend production build:

```bash
cd frontend
npm run build
```

Optional manual integration test against live Gemini API:

```bash
cd backend
node tests/manualIntegration.mjs
```

---

## Free-Tier Deployment Guide

- **Database**: MongoDB Atlas M0 (free tier) via `MONGO_URL`
- **Redis**: Upstash Redis (free tier) via `REDIS_URL` (or `DISABLE_REDIS=true` for sync mode)
- **Backend**: Render Free Web Service / Railway / Fly.io (pointing to `backend/Dockerfile` or `npm start`)
- **Frontend**: Vercel / Netlify / Cloudflare Pages (root `frontend`, build `npm run build`, output `dist`, `VITE_API_URL=https://your-backend-url/api`)

---

## Security Considerations & Current Limitations

- **Security**: All user credentials are encrypted using AES-256-GCM; private/loopback/metadata IPs are blocked on outbound HTTP requests and MCP URLs; arbitrary shell (`stdio`) MCP spawning is disabled; unauthorized agent tools are rejected before Gemini is invoked.
- **Current Limitations**:
  - BullMQ queue features require an active Redis instance; without Redis, jobs run in synchronous in-process mode.
  - Real-time canvas execution updates use mutation responses and periodic polling rather than WebSockets/SSE.
  - External MCP servers use `StreamableHTTPClientTransport`; local `stdio` command spawning is intentionally omitted for security.
