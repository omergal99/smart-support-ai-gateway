# SmartSupport-AI Gateway

A production-ready, full-stack AI support ticket resolution system powered by **LangGraph.js**, **LangChain**, and **Langfuse** observability. Built to demonstrate agentic workflow design, type-safe LLM outputs, resilience patterns, and clean full-stack engineering to recruiters.

## Images UI locally
![screenshot](./docs/images/langfuse-session.png)
![screenshot](./docs/images/smart-support-ai-gateway.png)

## Architecture

```mermaid
flowchart TD
    A[POST /api/tickets] --> B[LangGraph State Machine]
    B --> C[Enricher Node]
    C -->|Mock DB Lookup| D[(Customer Database)]
    C --> E[RAG Lookup Node]
    E -->|Vector Search| F[(Knowledge Base)]
    E --> G[Decision Node]
    G -->|Structured JSON| H{Zod Validation}
    H -->|Parse Fail| I[Self-Healing Retry]
    I --> G
    H -->|Valid| J[Guardrails Engine]
    J --> K[Final Decision]
    K --> L[Response + Execution Logs]

    subgraph Observability
        M[Langfuse Traces]
    end

    B -.-> M
    G -.-> M
```

### Pipeline Nodes

| Node | Responsibility |
|------|---------------|
| **Enricher** | Looks up customer profile (tier, LTV, account status) from a mock database tool |
| **RAG Lookup** | Retrieves relevant knowledge-base chunks via in-memory vector search |
| **Decision** | LLM generates a structured decision (resolve / escalate / request_info) validated by Zod |

### Resilience & Guardrails

- **Self-healing retry**: If the LLM returns malformed JSON, the decision node retries up to `MAX_JSON_RETRIES` times with corrective hints
- **Deterministic guardrails**: Hardcoded policy rules override LLM decisions — e.g., blocking escalation for standard-tier billing disputes under $50, or redirecting suspended-account escalations to payment verification

## Business ROI

| Metric | Impact |
|--------|--------|
| **Auto-resolution rate** | Password resets, billing FAQs, and rate-limit explanations resolve without human agents |
| **Escalation cost reduction** | Guardrails prevent unnecessary Tier-2/3 escalations (~$15–45/ticket saved) |
| **Mean time to resolution** | Agent pipeline completes in seconds vs. minutes of manual triage |
| **Observability** | Langfuse traces capture token usage, node transitions, and costs for continuous optimization |
| **Compliance** | Deterministic guardrails enforce refund policy and account-status rules regardless of LLM output |

## Tech Stack

- **Backend**: Node.js 20+, TypeScript, Express, LangGraph.js, LangChain, Langfuse SDK, Zod, Vitest
- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS
- **Infrastructure**: Docker Compose (Langfuse v3 stack)
- **Tooling**: Makefile, ESLint, Prettier, GitHub Actions CI

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose (optional, for Langfuse)
- Make

### 1. Setup

```bash
make setup
```

This installs dependencies and copies `backend/.env.example` → `backend/.env`.

### 2. Start Langfuse (Optional)

```bash
make langfuse-up
```

Langfuse UI: [http://localhost:3000](http://localhost:3000)

Create a project in Langfuse, then add keys to `backend/.env`:

```env
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_BASE_URL=http://localhost:3000
```

### 3. Run the Application

```bash
make dev
```

| Service | URL |
|---------|-----|
| Frontend Dashboard | [http://localhost:5173](http://localhost:5173) |
| Backend API | [http://localhost:4000](http://localhost:4000) |
| Health Check | [http://localhost:4000/health](http://localhost:4000/health) |

> **No OpenAI API key?** The backend uses a built-in mock LLM that returns deterministic decisions based on ticket keywords. Set `OPENAI_API_KEY` in `backend/.env` to use real GPT models.

### 4. Submit a Ticket

```bash
curl -X POST http://localhost:4000/api/tickets \
  -H "Content-Type: application/json" \
  -d '{
    "subject": "Password reset help",
    "description": "I forgot my password and need to reset it.",
    "customerId": "cust-001"
  }'
```

## Mock Customers

| ID | Name | Tier | Status |
|----|------|------|--------|
| `cust-001` | Alice Johnson | Enterprise | Active |
| `cust-002` | Bob Martinez | Standard | Active |
| `cust-003` | Carol Chen | Premium | Suspended |
| `cust-004` | David Park | Standard | Trial |

Try the **Billing Refund ($29)** sample with `cust-002` to see the guardrail block escalation and auto-resolve instead.

## Makefile Commands

```bash
make help          # Show all commands
make setup         # Install deps + copy .env
make dev           # Start backend + frontend
make langfuse-up   # Start Langfuse stack
make test          # Run backend tests
make lint          # Lint both packages
make typecheck     # TypeScript check
make build         # Production build
make clean         # Remove artifacts
```

## Project Structure

```
├── docker-compose.yml         # Langfuse local stack
├── Makefile                   # Automation commands
├── .github/workflows/ci.yml   # CI pipeline
├── backend/
│   ├── src/
│   │   ├── app.ts             # Express server (POST /api/tickets)
│   │   ├── agent/             # LangGraph workflow, nodes, guardrails
│   │   ├── tools/             # Mock DB lookup
│   │   ├── data/              # RAG knowledge base
│   │   └── infrastructure/    # Langfuse, LLM, vector store
│   └── tests/                 # Vitest unit & integration tests
└── frontend/
    └── src/                   # React dashboard
```

## API Reference

### `POST /api/tickets`

**Request:**
```json
{
  "subject": "string",
  "description": "string",
  "customerId": "string"
}
```

**Response:**
```json
{
  "ticketId": "uuid",
  "decision": {
    "action": "resolve | escalate | request_info",
    "confidence": 0.92,
    "reasoning": "...",
    "suggestedResponse": "...",
    "category": "billing"
  },
  "logs": [{ "node": "enricher", "timestamp": "...", "message": "...", "data": {} }],
  "guardrailApplied": false,
  "traceId": "langfuse-trace-id",
  "enrichedData": {},
  "ragContext": ["..."]
}
```

## Testing

```bash
make test
```

Tests cover:
- Full LangGraph pipeline execution (enricher → RAG → decision)
- Zod schema validation and markdown-fence JSON parsing
- Deterministic guardrail overrides
- Express API integration via Supertest

## CI/CD

GitHub Actions runs on push/PR to `main`:
1. Install dependencies
2. ESLint (backend + frontend)
3. TypeScript type-check
4. Vitest test suite
5. Frontend production build

## License

MIT
