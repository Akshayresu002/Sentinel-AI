# SentinelAI

Adaptive AI-Driven Cyber Defense System with Optimized Response Times.

SentinelAI is an enterprise-grade, local-first Security Operations Center (SOC) platform designed to ingest security logs, detect anomalies using machine learning, classify threats, dynamically assess risk, and trigger automated mitigations. It features a local LLM explanation engine powered by Ollama (Qwen2.5:1.5B) to explain incidents, recommend mitigations, and run conversational audits.

---

## Architecture Topology

The following diagram illustrates the data flow and system boundaries of the SentinelAI architecture:

```mermaid
graph TD
    %% Clients & Interfaces
    UA[SOC Analyst Web UI] <-->|WebSockets & JSON APIs| API[FastAPI Gateway]
    
    %% Ingest Pipelines
    SA[Simulated Attack Vectors] -->|REST /api/logs/ingest| API
    
    subgraph Core Backend Application
        API -->|Enqueue Jobs| Redis[(Redis Broker)]
        API -->|Read/Write Session| DB[(PostgreSQL Database)]
        
        %% Machine Learning & Analysis
        API <-->|Inference Pipeline| ML[scikit-learn Anomaly Engine]
        ML -->|Random Forest| RF[Threat Classifier]
        ML -->|Isolation Forest| IF[Anomaly Detector]
        
        %% AI services
        API <-->|Local REST API| OLLAMA[Ollama LLM Orchestrator]
        OLLAMA <-->|Local Weights| LLM[Qwen2.5:1.5B]
    end
    
    subgraph Background Worker Nodes
        Worker[Celery/Background Worker] <-->|BLPOP Jobs| Redis
        Worker -->|Persist Detections| DB
    end
```

---

## Core Enterprise Modules

### 1. Unified SOC Command Deck
- **Interactive Metric Panels**: Real-time display of active incidents, threat thresholds, aggregate risk indices, and streaming events.
- **Threat Vector Radars**: Polar coordinate charts mapping incoming log frequencies, SSH dictionary patterns, and system call anomalies.
- **Real-Time Timelines**: Chronological feed of critical alerts synced over low-latency WebSockets.
- **Asset Heatmaps**: High-density grid display indicating system node criticality (Critical, High, Medium, Low) and threat posture.

### 2. Cybersecurity Intelligence
- **MITRE ATT&CK Matrix**: Fully integrated tactics mapper matching active incidents to specific techniques (e.g., T1110 SSH Brute Force, T1003 OS Credential Dumping, T1048 Exfiltration).
- **IOC Repository**: Database listing Indicators of Compromise (malicious IPs, MD5 file hashes, C2 command strings) linked to the system logger.
- **Attack Kill Chain**: Stage-based visualization highlighting attack progress from initial access to actions on objectives.

### 3. Cognitive Incident Copilot
- **Remediation Advisories**: Contextual incident descriptions summarizing logs, asset context, and mitigation steps.
- **Analyst Chat Interface**: Full-fledged conversational LLM helper to consult security policies, generate shell commands, and summarize historical trends.
- **Playbook Checklists**: Interactively tracks the SOC response cycle (containment, investigation, recovery).

### 4. Enterprise Compliance & Reporting
- **PDF Exporter**: Formats full incident reports into printer-friendly documents containing metadata, risk scoring, and mitigation audits.
- **CSV & JSON Exporters**: Instant CSV spreadsheet generation and raw JSON telemetry dumps for external SIEM integration.

---

## Directory Layout

```text
├── backend/
│   ├── app/
│   │   ├── api/             # FastAPI Endpoint Routers (auth, logs, assets, incidents, ws)
│   │   ├── core/            # Security Configs, DB Sessions, logging
│   │   ├── models/          # SQLAlchemy Database Schemas
│   │   ├── schemas/         # Pydantic Input/Output Validation Models
│   │   ├── services/        # ML Pipe, LLM Orchestrator, Worker Nodes
│   │   └── tests/           # pytest suites
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── context/         # Auth, WebSockets React States
│   │   ├── App.tsx          # SOC Dashboard, Matrix views, chat client
│   │   └── index.css        # Tailwind & Cyber custom theme styling
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml       # Multi-container Orchestration
```

---

## Installation & Getting Started

### Prerequisites
1. **Docker & Docker Compose**: Ensure the Docker daemon is running locally.
2. **Ollama (Optional but Recommended)**: Installed locally for running local LLMs. If Ollama is running on the host system, the container will automatically leverage the model. If not, the application automatically handles connection fallbacks.

### Setup Instructions

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/your-repo/sentinel-ai.git
   cd sentinel-ai
   ```

2. **Configure Environment Variables**:
   Create a `.env` file in the root directory (optional, default values are embedded in `docker-compose.yml`):
   ```env
   POSTGRES_DB=sentineldb
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=secretpassword
   REDIS_URL=redis://redis:6379/0
   SECRET_KEY=generate-a-secure-random-secret-key-here
   OLLAMA_BASE_URL=http://host.docker.internal:11434
   ```

3. **Orchestrate Containers**:
   ```bash
   docker-compose up --build
   ```

4. **Verify Bootstrapping Sequence**:
   - The backend checks for the existence of `qwen2.5:1.5b`. If missing, it communicates with the local Ollama instance and triggers a stream-based pull operation: `ollama pull qwen2.5:1.5b`.
   - The database migrations apply, and the scikit-learn anomaly classifiers are trained on-the-fly.

5. **Access the Interfaces**:
   - **SOC Dashboard**: `http://localhost:5173`
   - **Interactive API Documentation (Swagger)**: `http://localhost:8000/docs`

---

## Developer Guide

### Running Backend Tests
Backend testing uses an in-memory SQLite database configuration to run integration validations on auth tokens, log ingestion, and incident workers:
```bash
cd backend
python -m pytest -o asyncio_mode=auto
```

### Simulating Attacks (Demo Deck)
1. Register an account inside the web interface (the first registered user is automatically promoted to the **Admin** role).
2. Go to the **SOC Simulation Deck** tab.
3. Click **Seed Database Environment** to automatically populate assets (Domain Controller, Database, Web Gateway) and trigger threat scenarios.
4. Go to the **Live Log Stream** terminal to watch WebSocket updates trigger.
5. In the **Incidents DB** tab, select an incident, and click **Advise Me** to execute the local LLM explanation engine.

---

## Security Compliance & Hardening
- **Access Control (RBAC)**: All endpoints are verified using JWT tokens and Role Based Access Controls (`admin`, `analyst`, `viewer`).
- **SQLi Prevention**: SQLAlchemy Object-Relational Mapping parameters are fully bound to mitigate SQL injection vectors.
- **XSS & CSRF Mitigation**: Vite-built React compilation ensures raw HTML logging strings are escaped during UI rendering.
