# CloudVote — PostgreSQL CI/CD Portfolio Project

CloudVote is a polished full-stack voting application built to demonstrate an end-to-end DevOps workflow: frontend development, REST APIs, PostgreSQL persistence, automated testing, containerization, CI/CD, and Kubernetes deployment.

## Features

- Modern responsive voting interface
- Node.js and Express REST API
- PostgreSQL database with connection pooling
- Atomic SQL transactions for vote submission
- Database-level duplicate-vote protection
- Automatic table creation and candidate seeding
- Database-aware health endpoint
- Automated API tests using an in-memory PostgreSQL-compatible test database
- Docker Compose environment with application and PostgreSQL services
- GitHub Actions test, image build, and registry publishing pipeline
- Kubernetes application and PostgreSQL manifests with secrets, probes, persistence, and resource limits

## Technology Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express
- Database: PostgreSQL 16 and `node-postgres`
- Testing: Node Test Runner, Supertest, and pg-mem
- CI/CD: GitHub Actions
- Containers: Docker and Docker Compose
- Orchestration: Kubernetes
- GitOps Continuous Delivery: Argo CD

## Recommended: Run with Docker Compose

Docker Compose starts both PostgreSQL and the web application.

```bash
cp .env.example .env
docker compose up --build
```

Open `http://localhost:3000`.

Stop the services:

```bash
docker compose down
```

Remove the PostgreSQL data volume as well:

```bash
docker compose down -v
```

## Run Locally with an Existing PostgreSQL Server

Create a PostgreSQL database and set the connection string:

```bash
cp .env.example .env
npm install
export DATABASE_URL=postgresql://cloudvote:cloudvote_password@localhost:5432/cloudvote
export ADMIN_KEY=replace-with-a-strong-secret
npm test
npm start
```

The application automatically creates its tables and seeds four candidates during startup.

## Environment Variables

| Variable | Purpose | Example |
|---|---|---|
| `PORT` | Application port | `3000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:password@host:5432/database` |
| `DB_SSL` | Enable SSL for managed cloud databases | `false` |
| `DB_POOL_MAX` | Maximum PostgreSQL pool connections | `10` |
| `ADMIN_KEY` | Secret required by the reset endpoint | strong random value |

For Render, Railway, Neon, Supabase, or another managed PostgreSQL provider, use the supplied connection URL and set `DB_SSL=true` when required by that provider.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Checks the API and PostgreSQL connection |
| GET | `/api/candidates` | Returns candidates and current totals |
| POST | `/api/vote` | Records one vote per browser token |
| POST | `/api/admin/reset` | Resets data using the `x-admin-key` header |

Example request:

```json
{
  "candidateId": 1,
  "voterToken": "unique-browser-token"
}
```

## GitOps CI/CD Architecture

```
Developer Push (main)
        │
        ▼
 GitHub Actions CI
  ├─ 1. Run Automated Unit & API Tests
  ├─ 2. Build Container Image
  ├─ 3. Push Image to GHCR (ghcr.io/rahulrangani76/cloudvote:v<run_number>)
  └─ 4. Update image tag in k8s/deployment.yaml on 'deploy' branch
        │
        ▼
   GitOps Sync (Argo CD)
  ├─ Monitors 'deploy' branch (path: k8s)
  ├─ Detects updated image tag / manifest changes
  └─ Automatically reconciles and deploys to Kubernetes cluster
        │
        ▼
 Kubernetes Cluster (Pods, Services, PVC)
```

## Argo CD GitOps Setup

### 1. Automated Setup (Recommended)

Make sure your local Kubernetes cluster is running (Docker Desktop with Kubernetes enabled, Minikube, or Kind).

**On Windows (PowerShell):**
```powershell
.\argocd\setup-argocd.ps1
```

**On Linux / macOS / WSL (Bash):**
```bash
chmod +x ./argocd/setup-argocd.sh
./argocd/setup-argocd.sh
```

### 2. Manual Step-by-Step Setup

If you prefer to run commands manually:

1. **Create the Argo CD namespace and install Argo CD:**
   ```bash
   kubectl create namespace argocd
   kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml --server-side
   ```

2. **Wait for Argo CD server to start:**
   ```bash
   kubectl wait --for=condition=available deployment -l app.kubernetes.io/name=argocd-server -n argocd --timeout=300s
   ```

3. **Create the application secret in the default namespace:**
   ```bash
   kubectl apply -f k8s/secret.example.yaml
   ```

4. **Apply the Argo CD Application manifest:**
   ```bash
   kubectl apply -f argocd/application.yaml
   ```

5. **Access the Argo CD Web UI:**
   ```bash
   kubectl port-forward svc/argocd-server -n argocd 8080:443
   ```
   - URL: `https://localhost:8080` (bypass browser certificate warning)
   - Username: `admin`
   - Retrieve password:
     - PowerShell: `[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String((kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}")))`
     - Bash: `kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d`

6. **Access CloudVote Web Application:**
   ```
   http://localhost:30080
   ```

## Direct Kubernetes Deployment (Without Argo CD)

If you prefer to deploy manually using kubectl:

```bash
kubectl apply -f k8s/secret.example.yaml
kubectl apply -k k8s
kubectl get pods
kubectl get services
```

For a production environment, use a managed PostgreSQL service instead of running PostgreSQL inside the same Kubernetes cluster. Store production secrets with a secret manager rather than committing them to Git.

## Database Design

`candidates` stores candidate details and cached vote totals. `voters` stores one unique browser token per vote and references the selected candidate. A PostgreSQL transaction inserts the voter record and increments the candidate count atomically. The unique constraint on `voter_token` prevents duplicate votes even during concurrent requests.

## Suggested LinkedIn Project Description

**CloudVote: End-to-End PostgreSQL CI/CD & GitOps Voting Platform**

Built a full-stack voting application using Node.js, Express, PostgreSQL, Docker, GitHub Actions, Kubernetes, and Argo CD. Implemented PostgreSQL connection pooling, transaction-safe vote processing, database-level duplicate protection, automated API testing, container health checks, persistent storage, and an automated GitOps CI/CD pipeline where GitHub Actions tests, packages, and pushes container images, while Argo CD continuously monitors Git and reconciles state into the Kubernetes cluster.

## Strong Next Improvements

- Add JWT authentication and role-based administration
- Use database migrations with Prisma, Knex, or Flyway
- Add Prometheus metrics and Grafana dashboards
- Add Trivy image scanning and SonarQube analysis
- Provision cloud infrastructure with Terraform
- Integrate Sealed Secrets or External Secrets Operator for production secret management
