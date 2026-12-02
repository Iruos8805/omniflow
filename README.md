
# OmniFlow

OmniFlow is a distributed, asynchronous workflow orchestration and background job processing system built to offload heavy compute tasks—such as image processing—from synchronous web requests.

---

## Architecture

```text
┌──────────────────┐       ┌──────────────────┐       ┌──────────────────┐
│  React Frontend  │──────▶│   FastAPI API    │──────▶│   PostgreSQL 16  │
│  (Nginx :3000)   │       │  (Uvicorn :8000) │       │  (State Store)   │
└──────────────────┘       └────────┬─────────┘       └────────▲─────────┘
         ▲                          │                          │
         │                          ▼                          │
         │                 ┌──────────────────┐                │
         │                 │     Redis 7      │                │
         │                 │ (Message Broker) │                │
         │                 └────────┬─────────┘                │
         │                          │                          │
         │                          ▼                          │
         │                 ┌──────────────────┐                │
         │                 │    ARQ Worker    │────────────────┘
         │                 │(Scalable Fleet)  │
         │                 └────────┬─────────┘
         │                          │
         │                          ▼
         │                 ┌──────────────────┐
         └─────────────────│  LocalStack S3   │
         (Pre-signed URL)  │ (Object Storage) │
                           └──────────────────┘

```

### Tech Stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| **Frontend** | React, TypeScript, Vite, Nginx | Upload interface, live service health telemetry, real-time job state polling, and artifact downloads. |
| **API Gateway** | Python 3.12, FastAPI, Uvicorn | Request validation, job record creation, queue dispatch, and split-horizon S3 pre-signed URL generation. |
| **Task Queue** | Redis 7 | Asynchronous message broker decoupling API ingestion from worker execution. |
| **Worker Engine** | Python 3.12, ARQ, Pillow | Stateless competing consumers that pull jobs, process assets, upload results, and update state. |
| **Database** | PostgreSQL 16 | Persistent relational tracking of job lifecycles (`QUEUED` → `PROCESSING` → `COMPLETED` / `FAILED`). |
| **Object Storage** | LocalStack (AWS S3) | Local S3-compatible bucket storage (`omniflow-uploads`) for raw inputs and processed artifacts. |
| **Orchestration** | Docker, Docker Compose, `uv` | Multi-service networking, healthchecks, non-root system-level Python containers, and dynamic scaling. |

---

## Project Structure

```text
omniflow/
├── frontend/               # React + TypeScript UI & Nginx production Dockerfile
├── infra/
│   ├── docker/             # Development compose configurations
│   └── k8s/                # Kubernetes manifests (Deployments, StatefulSets, Services)
├── services/
│   ├── api/                # FastAPI gateway, DB models, S3 pre-signed URL handler
│   └── worker/             # ARQ asynchronous background task consumer
└── docker-compose.yml      # Full-stack multi-container orchestration

```

---

## Quick Start

### Prerequisites

* Docker Engine & Docker Compose v2+

### 1. Start the Stack

Build and launch all 6 services (`postgres`, `redis`, `localstack`, `api`, `worker`, `frontend`):

```bash
docker compose up --build -d

```

### 2. Provision the S3 Bucket

Create the upload bucket inside LocalStack:

```bash
docker exec -it omniflow-s3 awslocal s3 mb s3://omniflow-uploads

```

### 3. Verify Services

Check container health and access the interfaces:

```bash
docker compose ps

```

* **Web Dashboard:** `http://localhost:3000`
* **API Health Check:** `http://localhost:8000/healthz`
* **API Swagger Docs:** `http://localhost:8000/docs`
* **LocalStack S3 Endpoint:** `http://localhost:4566`

---

## Horizontal Worker Scaling

The `worker` service uses the competing-consumers pattern against the shared Redis queue and omits a static `container_name` to allow dynamic replica scaling:

```bash
# Scale out to 3 concurrent workers
docker compose up --scale worker=3 -d

# Scale back in to 1 worker
docker compose up --scale worker=1 -d

```

---

## Roadmap

* [x] **Phase 1–3:** Core FastAPI, ARQ, PostgreSQL, Redis, LocalStack S3, and React pipeline
* [x] **Phase 4:** Full Docker containerization, healthchecks, split-horizon S3 URLs, and worker scaling
* [ ] **Phase 5:** Kubernetes deployment manifests (`infra/k8s/`) with Deployments, StatefulSets, ConfigMaps, and Secrets

```

```
