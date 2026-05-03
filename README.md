# Defensive Security Dashboard

An academic final-year project implementing a defensive-only web security dashboard for authorized domain assessment, safe scan orchestration, OWASP ZAP baseline ingestion, findings review, and report generation.

---

## Abstract

The **Defensive Security Dashboard** is a full-stack web application designed to support authorized and controlled security assessment workflows. The system allows a user to define authorized domain roots, add target hostnames under those roots, queue safe security checks, review normalized findings, and generate downloadable reports in JSON or HTML format.

The project is intentionally scoped for **defensive security**. It does not automate exploitation, destructive payload delivery, credential attacks, denial-of-service activity, or unauthorized reconnaissance. Instead, it focuses on safe TCP port probing over a fixed port set, passive subdomain discovery, DNS resolution checks, and ingestion of OWASP ZAP baseline JSON for SQL injection and cross-site scripting alert normalization.

From an engineering perspective, the project demonstrates a modern web architecture using **Next.js App Router**, **React**, **Prisma**, **SQLite**, **Zod**, and a queue-backed scan runner. It includes authentication, authorization scoping, data validation, asynchronous job processing, persistent findings, report export, and automated tests.

---

## Project Objectives

The primary objective of this project is to provide a clean, understandable, and safe interface for domain owners or authorized users to perform limited defensive checks against assets they control.

The project aims to:

- Provide an authenticated dashboard for managing authorized security assessment targets.
- Enforce explicit domain authorization before scans can be queued.
- Run safe, bounded, defensive scan jobs through a queue-based processing model.
- Normalize scan outputs into structured findings.
- Support OWASP ZAP baseline JSON ingestion for SQLi and XSS findings.
- Generate human-readable and machine-readable reports.
- Maintain a clear ethical boundary around authorized testing only.
- Demonstrate full-stack implementation practices suitable for academic evaluation.

---

## Scope and Ethical Boundary

This application is built only for **authorized defensive testing**. The user must own the domain or have explicit written permission to assess it. The dashboard reinforces this by requiring a domain root to be authorized before targets under that root can be added.

The system deliberately avoids offensive automation. In particular, it does **not**:

- Exploit vulnerabilities.
- Run payload attacks.
- Brute force credentials.
- Scan arbitrary internet hosts without authorization.
- Perform denial-of-service testing.
- Bypass authentication or access controls.
- Store or distribute exploit code.

The supported checks are limited to:

- Safe TCP connect probing on a fixed list of ports.
- Passive certificate-transparency based subdomain discovery.
- DNS resolution checks for discovered subdomain candidates.
- Parsing and normalizing externally generated OWASP ZAP baseline JSON.

---

## System Overview

At a high level, the application provides a browser-based dashboard backed by authenticated API routes, a SQLite database, and a scan runner that processes queued jobs.

```mermaid
flowchart LR
    User["Authenticated User"] --> UI["Next.js / React Dashboard"]
    UI --> API["App Router API Routes"]
    API --> Auth["Session + Authorization Checks"]
    API --> DB[("SQLite Database via Prisma")]
    API --> Runner["In-App Scan Runner"]
    Worker["Optional Worker Process"] --> Runner
    Runner --> Port["Safe Port Scanner"]
    Runner --> Subdomain["Passive Subdomain Scanner"]
    Runner --> Zap["ZAP JSON Normalizer"]
    Port --> DB
    Subdomain --> DB
    Zap --> DB
    DB --> Reports["JSON / HTML Reports"]
```

The dashboard follows a simple operational model:

1. The user signs in.
2. The user authorizes a domain root, such as `example.com`.
3. The user adds a target hostname, such as `www.example.com`.
4. The user queues a scan job.
5. The scan runner processes the job.
6. Findings are stored and displayed.
7. The user exports a report.

---

## Key Features

### 1. Authentication

The application includes demo authentication with HTTP-only cookie-backed sessions. Login credentials are read from environment variables and initialized into the database when needed.

Default development credentials:

```text
Username: demo
Password: demo123
```

### 2. Authorized Domain Management

Users can add domain roots they own or are authorized to test. A target hostname must match either:

- A built-in allowlisted root.
- A root configured through `ALLOWLIST_ROOTS`.
- A user-added root stored in the database.

For example, if `example.com` is authorized, then:

```text
example.com
www.example.com
app.example.com
api.dev.example.com
```

are treated as valid target hostnames under that root.

### 3. Target Management

Targets are normalized hostnames stored with their matched root domain. This makes it clear which authorized root permits each target.

### 4. Queue-Based Scan Processing

Scan jobs are persisted with explicit lifecycle states:

```text
queued -> running -> completed
queued -> running -> failed
```

The application includes an in-app runner that starts processing queued jobs after scan creation and when the dashboard polls for scan data. A separate worker process is also available for background processing.

### 5. Safe Port Scanning

The port scanner performs TCP connect checks only against a fixed safe port list:

```text
80, 443, 8080, 8443, 3000, 40123
```

Open ports are recorded as findings with low or informational severity.

### 6. Passive Subdomain Discovery

Subdomain discovery uses certificate transparency data from `crt.sh`, followed by DNS resolution checks. This is passive discovery and does not perform aggressive enumeration.

### 7. OWASP ZAP Baseline JSON Ingestion

The dashboard supports SQL injection and XSS workflows by accepting OWASP ZAP baseline JSON output. The application parses and normalizes the supplied report into findings. ZAP itself is not executed by the dashboard.

### 8. Report Generation

Reports can be generated from selected scan jobs and exported as:

- JSON
- HTML

Reports summarize findings and preserve evidence in a format suitable for review or submission.

---

## Architecture

### Application Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        Login["Login Page"]
        Dashboard["Dashboard UI"]
    end

    subgraph Server["Next.js Server Layer"]
        AuthRoutes["Auth Routes"]
        AllowlistRoutes["Allowlist Routes"]
        TargetRoutes["Target Routes"]
        ScanRoutes["Scan Routes"]
        ReportRoutes["Report Routes"]
    end

    subgraph Domain["Domain Logic"]
        AuthLib["Authentication"]
        TargetLib["Target + Allowlist Validation"]
        ScanRunner["Scan Runner"]
        ReportLib["Report Builder"]
        Schemas["Zod Schemas"]
    end

    subgraph ScanModules["Scanner Modules"]
        PortScanner["Port Scanner"]
        SubdomainScanner["Subdomain Scanner"]
        ZapNormalizer["ZAP Normalizer"]
    end

    subgraph Persistence["Persistence"]
        Prisma["Prisma Client"]
        SQLite[("SQLite")]
    end

    Login --> AuthRoutes
    Dashboard --> AllowlistRoutes
    Dashboard --> TargetRoutes
    Dashboard --> ScanRoutes
    Dashboard --> ReportRoutes
    AuthRoutes --> AuthLib
    AllowlistRoutes --> TargetLib
    TargetRoutes --> TargetLib
    ScanRoutes --> ScanRunner
    ReportRoutes --> ReportLib
    ScanRunner --> PortScanner
    ScanRunner --> SubdomainScanner
    ScanRunner --> ZapNormalizer
    AuthLib --> Prisma
    TargetLib --> Prisma
    ScanRunner --> Prisma
    ReportLib --> Prisma
    Prisma --> SQLite
```

### Data Model

```mermaid
erDiagram
    User ||--o{ Session : owns
    User ||--o{ ScanJob : requests
    User ||--o{ Report : creates
    User ||--o{ AllowlistedRoot : authorizes
    Target ||--o{ ScanJob : receives
    ScanJob ||--o{ Finding : produces
    ScanJob ||--o{ ReportScan : included_in
    Report ||--o{ ReportScan : contains

    User {
        int id
        string username
        string passwordHash
        datetime createdAt
        datetime updatedAt
    }

    AllowlistedRoot {
        int id
        string rootDomain
        int createdById
        datetime createdAt
        datetime updatedAt
    }

    Target {
        int id
        string hostname
        string rootDomain
        int createdBy
        datetime createdAt
        datetime updatedAt
    }

    ScanJob {
        int id
        string type
        string status
        int targetId
        int requestedById
        json options
        json rawResult
        string errorMessage
        datetime startedAt
        datetime completedAt
    }

    Finding {
        int id
        string category
        string severity
        string title
        string evidence
        string source
        int jobId
    }

    Report {
        int id
        string title
        json summaryJson
        string summaryHtml
        int createdById
        datetime createdAt
    }
```

### Scan Lifecycle

```mermaid
stateDiagram-v2
    [*] --> queued: User queues scan
    queued --> running: Runner claims job
    running --> completed: Scanner succeeds
    running --> failed: Scanner throws error
    completed --> [*]
    failed --> [*]
```

### Authorized Target Workflow

```mermaid
sequenceDiagram
    actor User
    participant UI as Dashboard UI
    participant API as API Routes
    participant TargetLib as Allowlist Validation
    participant DB as SQLite

    User->>UI: Enter domain root
    UI->>API: POST /api/allowlist
    API->>TargetLib: Normalize and validate root
    TargetLib->>DB: Upsert AllowlistedRoot
    DB-->>API: Saved root
    API-->>UI: Authorized root

    User->>UI: Enter target hostname
    UI->>API: POST /api/targets
    API->>TargetLib: Match hostname to authorized root
    TargetLib->>DB: Store target
    DB-->>API: Saved target
    API-->>UI: Target available for scans
```

---

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 19 | Interactive dashboard UI |
| Framework | Next.js 16 App Router | Routing, server rendering, API routes |
| Styling | Tailwind CSS 4 | Utility-first interface styling |
| Database ORM | Prisma 7 | Type-safe persistence layer |
| Database | SQLite | Local relational storage |
| Validation | Zod | Runtime request validation |
| Logging | Pino | Structured server logs |
| Queueing | p-queue | Controlled scan concurrency |
| Tests | Node test runner + tsx | TypeScript test execution |

---

## Directory Structure

```text
.
├── app/
│   ├── api/                 # Next.js route handlers
│   ├── dashboard/           # Authenticated dashboard route
│   ├── login/               # Login route
│   ├── globals.css          # Global styling and tokens
│   └── layout.tsx           # Root layout and metadata
├── components/
│   ├── dashboard-client.tsx # Interactive dashboard client component
│   └── login-form.tsx      # Login form
├── lib/
│   ├── scanners/            # Port, subdomain, and ZAP processing modules
│   ├── auth.ts              # Session and demo user logic
│   ├── scan-runner.ts       # Shared scan processing runner
│   ├── targets.ts           # Hostname and allowlist validation
│   ├── reports.ts           # Report generation logic
│   └── schemas.ts           # Zod request schemas
├── prisma/
│   ├── schema.prisma        # Prisma data model
│   └── init.sql             # SQLite initialization SQL
├── tests/                   # Automated tests
├── worker/
│   └── index.ts             # Optional external worker loop
└── README.md
```

---

## API Overview

| Endpoint | Method | Description |
|---|---:|---|
| `/api/auth/login` | `POST` | Authenticate demo user and create session |
| `/api/auth/logout` | `POST` | Clear active session |
| `/api/auth/session` | `GET` | Read current session |
| `/api/allowlist` | `GET` | List built-in and user-added authorized roots |
| `/api/allowlist` | `POST` | Add a user-authorized root domain |
| `/api/targets` | `GET` | List stored targets |
| `/api/targets` | `POST` | Add an allowlisted target hostname |
| `/api/scans` | `GET` | List recent scan jobs and findings |
| `/api/scans` | `POST` | Queue a new scan job |
| `/api/scans/[id]` | `GET` | Fetch one scan job |
| `/api/reports` | `GET` | List generated reports |
| `/api/reports` | `POST` | Generate a report from job IDs |
| `/api/reports/[id]` | `GET` | Download report as JSON or HTML |

---

## Installation and Setup

### Prerequisites

Install the following before running the project:

- Node.js 20 or newer
- npm
- Git

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Create or update `.env`:

```bash
DATABASE_URL="file:./dev.db"
DUMMY_AUTH_USERNAME="demo"
DUMMY_AUTH_PASSWORD="demo123"
ALLOWLIST_ROOTS="juice-shop.herokuapp.com"
SESSION_TTL_HOURS="12"
WORKER_CONCURRENCY="2"
```

### 3. Generate Prisma Client

```bash
npm run prisma:generate
```

### 4. Synchronize the Database

```bash
npm run db:push
```

Alternatively, initialize the SQLite database from the SQL file:

```bash
npm run db:init
```

### 5. Start the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

If port `3000` is already in use, Next.js may provide another local port.

---

## Operating the Dashboard

### Login

Navigate to `/login` and sign in with the configured demo credentials.

### Authorize a Domain Root

In the dashboard, add a domain root you own or are authorized to test:

```text
example.com
```

### Add a Target Hostname

After the root has been authorized, add a target under that root:

```text
www.example.com
```

### Queue a Scan

Select a target and choose a scan type:

- Port scan
- Subdomain scan
- SQL injection scan from ZAP JSON
- XSS scan from ZAP JSON

### Review Findings

Findings appear in the dashboard table with:

- Job ID
- Scan type
- Target hostname
- Severity
- Finding title
- Source

### Generate a Report

Enter one or more scan job IDs and generate a report. Reports can be downloaded as HTML or JSON.

---

## Scan Types

### Port Scan

The port scan performs TCP connect checks against a fixed list of safe ports. It records open ports as findings.

### Subdomain Scan

The subdomain scan retrieves passive certificate transparency data from `crt.sh`, filters entries under the authorized root, and checks whether candidates resolve through DNS.

### SQL Injection and XSS

The dashboard does not actively launch SQL injection or XSS attacks. Instead, it accepts OWASP ZAP baseline JSON output and normalizes relevant alerts into the findings model.

This keeps the project focused on safe ingestion, classification, and reporting rather than offensive automation.

---

## Testing

Run the automated test suite:

```bash
npm test
```

The test suite covers:

- Allowlist validation.
- Hostname normalization.
- Schema validation.
- Deterministic port probe behavior.
- Scan runner failure handling.
- OWASP ZAP alert normalization.

Run linting:

```bash
npm run lint
```

Run a production build:

```bash
npm run build
```

---

## Validation Strategy

The application uses multiple validation layers:

1. **Client workflow constraints** guide users through domain authorization before target creation.
2. **Zod schemas** validate incoming request bodies.
3. **Hostname normalization** rejects blank values, localhost, and IP addresses.
4. **Allowlist matching** ensures targets belong to authorized roots.
5. **Database constraints** enforce unique users, targets, and allowlisted roots.
6. **Scan status transitions** preserve job lifecycle integrity.

---

## Security Considerations

The following security measures are implemented:

- HTTP-only session cookies.
- SameSite cookie policy.
- Server-side authorization checks for API routes.
- Explicit allowlist validation before target creation and scan queueing.
- No client-side trust for scan authorization.
- Fixed safe-port scan list.
- No active exploitation module.
- Zod validation for request payloads.
- Structured error handling for failed scan jobs.

Known limitations:

- Demo authentication is suitable for academic demonstration, not production deployment.
- Domain ownership is based on user attestation, not DNS TXT verification.
- SQLite is used for local simplicity.
- The root-domain parser intentionally uses a simple last-two-label strategy and does not implement the public suffix list.

---

## Academic Relevance

This project demonstrates concepts relevant to software engineering, web security, and applied systems design:

- Full-stack TypeScript development.
- Server-rendered React application architecture.
- Secure-by-design workflow constraints.
- Queue-based asynchronous processing.
- Relational database modeling.
- Input validation and normalization.
- Controlled defensive scanning.
- Report generation.
- Ethical boundaries in security tooling.
- Automated testing of security-sensitive logic.

The project is suitable for evaluation as a final-year submission because it combines practical implementation with responsible security design, clear architecture, and testable behavior.

---

## Future Enhancements

Potential extensions include:

- DNS TXT verification for domain ownership.
- Role-based access control.
- Multi-user tenant separation.
- Scheduled recurring scans.
- CSV and PDF report exports.
- More detailed severity scoring.
- Integration with official OWASP ZAP APIs.
- Historical trend charts.
- Notification support for completed scans.
- Public suffix list support for more accurate root-domain parsing.

---

## Limitations

The system is intentionally conservative. It is not a replacement for a professional vulnerability scanner, penetration testing platform, or security operations center. It is a focused academic implementation of a safe, scoped dashboard for authorized assessment workflows.

Its design favors clarity, safety, and explainability over aggressive scanning depth.

---

## Conclusion

The Defensive Security Dashboard presents a clean and responsible approach to web security assessment. It demonstrates how a modern web application can enforce authorization scope, coordinate safe scan jobs, normalize findings, and generate reports while maintaining a strong ethical boundary.

As a final-year project, it highlights both technical competence and security awareness: the system is practical enough to use, constrained enough to be safe, and structured enough to be evaluated academically.

---

## Author

Final Year Project Submission  
Defensive Security Dashboard  
Built with Next.js, React, Prisma, SQLite, and TypeScript
