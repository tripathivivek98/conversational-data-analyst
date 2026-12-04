# Conversational Data Analyst

A full-stack, natural-language banking analytics application built with **React, Node.js, TypeScript, SQLite, and Recharts**.

The application allows users to ask business questions in plain English and receive structured analytical responses, including summaries, KPI cards, data tables, bar charts, and line charts, with one-click copy support.

---

## Table of Contents

- [Architecture Overview](#1-architecture-overview)
- [Security & Safe Database Access](#2-security--safe-database-access)
- [Database Schema & Sample Datasets](#3-database-schema--sample-datasets)
- [Getting Started](#4-getting-started)
- [Supported Example Questions](#5-supported-example-questions)
- [Project Documentation](#6-project-documentation)
- [Production Readiness & Future Enhancements](#7-production-readiness--future-enhancements)
- [AI Tooling & Engineering Decisions](#8-ai-tooling--engineering-decisions)

---

## 1. Architecture Overview

The application follows a client-server architecture where the React frontend communicates with an Express API. The backend validates user questions, determines analytical intent, executes predefined SQL queries, and returns structured JSON responses.

### System Architecture

```text
+---------------------------+
|     React + TypeScript    |
|                           |
|  Chat Interface           |
|  Recharts Visualizations  |
|  KPI Cards & Data Tables  |
+-------------+-------------+
              |
              | POST /api/ask
              v
+---------------------------+
|   Express + TypeScript    |
|                           |
|  1. Input Validation      |
|  2. Intent & Dataset      |
|     Routing               |
|  3. Zod Allow-List        |
|     Verification          |
|  4. Parameterized SQL     |
|     Execution             |
+-------------+-------------+
              |
              | Read-only Queries
              v
+---------------------------+
|      SQLite Database      |
|                           |
|  - branches               |
|  - customers              |
|  - onboarding_applications|
|  - transactions           |
+---------------------------+
```

### Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Language | TypeScript |
| Backend | Node.js, Express |
| Database | SQLite |
| Query Validation | Zod |
| Data Visualization | Recharts |
| Testing | Vitest |
| Database Driver | better-sqlite3 |

---

## 2. Security & Safe Database Access

Instead of allowing an LLM or user prompt to generate and execute arbitrary SQL, the backend implements a **constrained intent-planning architecture**.

This approach ensures that database operations remain predictable, validated, and secure.

### Query Processing Pipeline

1. **Input Validation (`validateQuestion`)**
   - Rejects empty or oversized inputs.
   - Validates whether the question belongs to the banking analytics domain.
   - Prevents invalid questions from proceeding to query planning.

2. **Intent & Dataset Routing (`planIntent`)**
   - Maps natural-language questions to one of five supported analytical intents.
   - Identifies the required database tables.
   - Determines relevant query parameters.

3. **Schema Enforcement (`QueryIntentSchema`)**
   - Uses Zod for strict runtime validation.
   - Enforces an allow-list of supported query intents.
   - Validates numeric parameters, including `LIMIT` boundaries.

4. **Parameterized Query Execution (`executePlannedQuery`)**
   - Executes predefined, read-only SQL templates.
   - Uses bound parameters (`?`) to prevent SQL injection.
   - Avoids executing arbitrary SQL generated from user input.

---

## 3. Database Schema & Sample Datasets

The SQLite database is located at:

```text
server/data/banking.sqlite
```

It contains four normalized tables representing three logical banking domains.

### 3.1 Branch & Customer Information

**branches**

| Column | Description |
|---|---|
| id | Unique branch identifier |
| name | Branch name |
| region | Branch region |

**customers**

| Column | Description |
|---|---|
| id | Unique customer identifier |
| full_name | Customer's full name |
| segment | Retail or SME |
| branch_id | Associated branch identifier |
| created_at | Customer creation date |

### 3.2 Onboarding Applications

**onboarding_applications**

| Column | Description |
|---|---|
| id | Unique application identifier |
| customer_id | Associated customer identifier |
| branch_id | Associated branch identifier |
| segment | Retail or SME |
| status | Approved, Rejected, or Pending |
| submitted_at | Application submission date |

### 3.3 Transactions

**transactions**

| Column | Description |
|---|---|
| id | Unique transaction identifier |
| customer_id | Associated customer identifier |
| amount | Transaction amount |
| currency | Transaction currency |
| category | Transaction category |
| occurred_at | Transaction timestamp |

---

## 4. Getting Started

Follow these steps to set up and run the application locally.

### Prerequisites

Ensure the following tools are installed:

- **Node.js:** v18 or later
- **npm:** Node Package Manager
- **Git:** For repository cloning

### Step 1: Clone the Repository

```bash
git clone <your-repo-url>
cd conversational-data-analyst
```

### Step 2: Configure Environment Variables

Create the backend environment configuration:

```bash
cp server/.env.example server/.env
```

Update the environment variables in `server/.env` if required.

### Step 3: Install Backend Dependencies & Seed Database

```bash
cd server

npm install

npm run seed
```

This installs the backend dependencies and initializes the SQLite database with sample banking data.

### Step 4: Start the Backend Server

```bash
npm run dev
```

Backend server:

```text
http://localhost:4000
```

### Step 5: Install & Start the Frontend

Open a separate terminal:

```bash
cd client

npm install

npm run dev
```

Frontend application:

```text
http://localhost:5173
```

### Step 6: Run Automated Tests

Navigate to the server directory:

```bash
cd server

npm test
```

The test suite uses Vitest and an in-memory SQLite database to validate backend functionality.

---

## 5. Supported Example Questions

The application supports natural-language questions across onboarding, customer, branch, and transaction datasets.

| Example Question | Expected Output | Dataset |
|---|---|---|
| Show monthly onboarding applications by customer segment. | Line chart + Table | onboarding_applications |
| Which branches have the highest rejection rate? | KPI card + Bar chart + Table | onboarding_applications, branches |
| Compare retail and SME onboarding volumes. | Bar chart + Table | onboarding_applications |
| Show the top five customers by transaction value. | KPI card + Bar chart + Table | transactions, customers |

### Example User Experience

Users can interact with the application through a conversational chat interface.

**Input:**

```text
Compare retail and SME onboarding volumes.
```

**Response:**

- Analytical summary explaining the results.
- KPI cards highlighting key metrics.
- Bar chart comparing Retail and SME volumes.
- Tabular representation of the underlying data.
- One-click copy functionality.

---

## 6. Project Documentation

### Assumptions

- All seeded sample transactions are denominated in **USD** for consistent aggregation.
- Customer segments are restricted to `Retail` and `SME`.
- Onboarding statuses are restricted to `Approved`, `Rejected`, and `Pending`.
- Questions outside the banking analytics domain are rejected with HTTP `400` and a clear guidance message.

### Completed Functionality

- Chat-style React interface with clickable sample prompt chips.
- Natural-language question validation.
- Dataset selection and analytical intent routing.
- Safe, parameterized SQLite query execution.
- Structured analytical responses.
- Multiple visualization formats:
  - Textual summaries
  - KPI cards
  - Data tables
  - Bar charts
  - Line charts
- One-click copy functionality for:
  - Textual answers
  - JSON datasets
  - Chart images
- Graceful error handling for invalid prompts, malformed requests, and network/database failures.
- Automated unit and integration tests using Vitest and an in-memory SQLite database.

### Known Limitations

- Intent routing currently relies on deterministic keyword rules rather than a live LLM classifier.
- Complex multi-filter analytical questions outside supported templates may fall back to predefined behavior or validation feedback.
- Copying charts as PNG images depends on browser support for `ClipboardItem`. Unsupported browsers fall back to copying the underlying SVG markup.

---

## 7. Production Readiness & Future Enhancements

The following improvements would help transition the application from a local demonstration to a production-grade banking analytics platform.

### 7.1 Database & Read Isolation

- Migrate SQLite to managed PostgreSQL.
- Introduce a dedicated read-only database role.
- Implement connection pooling.
- Optimize analytical queries and indexing.

### 7.2 LLM-Based Structured Output Integration

- Integrate an LLM provider for more flexible natural-language understanding.
- Use structured JSON outputs (`response_format`).
- Map LLM responses directly to the existing `QueryIntentSchema` Zod allow-list.
- Never execute raw SQL generated by the LLM.

### 7.3 Security & Governance

- Implement authentication and role-based access control (RBAC).
- Restrict branch managers to their authorized branch data.
- Add API rate limiting and request timeouts.
- Configure database query execution limits, such as PostgreSQL `statement_timeout`.
- Maintain audit logs for analytical queries.

### 7.4 Observability & CI/CD

- Introduce structured application logging.
- Integrate OpenTelemetry for distributed tracing.
- Configure GitHub Actions for automated CI/CD.
- Run TypeScript type-checking, linting, and Vitest test suites on every pull request.

---

## 8. AI Tooling & Engineering Decisions

### AI Tools Used

AI-assisted development tools may be used for boilerplate scaffolding, code suggestions, debugging assistance, and UI styling.

**Tools:** ChatGPT / GitHub Copilot / Claude Code (update this list to reflect the tools actually used).

### Personal Architectural & Implementation Decisions

**1. Validated Intent-Based Query Engine**

Chose a validated intent-and-template query architecture instead of unrestricted text-to-SQL execution. This prevents arbitrary SQL execution and reduces SQL injection and destructive query risks.

**2. SQLite for Zero-Configuration Setup**

Selected SQLite with `better-sqlite3` to make the application easy to install, seed, run, and test locally without requiring external database infrastructure.

**3. Zod for Runtime Type Safety**

Used Zod at the query execution boundary to validate analytical intents, enforce supported parameters, and apply strict `LIMIT` constraints.

**4. Structured API Responses**

Designed the backend to return structured JSON responses so the frontend can consistently render summaries, KPIs, tables, and charts without coupling the UI to SQL implementation details.

---

## License

This project is intended for demonstration and evaluation purposes. Add an appropriate license if you plan to distribute it publicly.

---

**Built with React, TypeScript, Node.js, SQLite, and Recharts.**