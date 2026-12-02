# CloudVote — Voting App & GitOps CI/CD Demo

CloudVote is a full-stack voting app and a practical DevOps project. It combines a responsive web interface and Express API with PostgreSQL, automated tests, Docker containers, a GitHub Actions pipeline, Kubernetes, and Argo CD.

## Project at a glance

**A user casts a vote in the browser.** The API validates the candidate, then records the vote and updates the total in one database transaction. A unique database constraint rejects a second vote from the same browser token.

The project also demonstrates how a code change can move from a GitHub pull request to a running Kubernetes deployment:

```text
Browser → Node.js / Express API → PostgreSQL
                    ↑
GitHub → GitHub Actions → Docker image → GHCR
                                         ↓
                               deploy branch → Argo CD → Kubernetes
```

### What each part does

| Component | Role in this project |
|---|---|
| **Web app** | Responsive ballot, candidate cards, live totals, and a refresh button. |
| **Node.js + Express** | Serves the web app and exposes the voting and health-check API. |
| **PostgreSQL** | Stores candidates and votes; a transaction and unique token constraint protect vote updates. |
| **Automated tests** | Check health, seeded candidates, vote submission, duplicate-vote rejection, and invalid candidates. |
| **Docker + Docker Compose** | Package the app and run it with PostgreSQL locally. |
| **GitHub Actions** | Runs tests for pull requests and pushes to `main`; on a push to `main`, it also builds and publishes the image. |
| **Kubernetes** | Runs the app and PostgreSQL using Deployments, Services, probes, resource limits, secrets, and persistent storage. |
| **Argo CD** | Watches the `deploy` branch's `k8s` folder and reconciles those manifests with the Kubernetes cluster. |

### CI/CD and GitOps flow

1. Open a pull request or push a change to `main`. GitHub Actions installs dependencies and runs `npm test`.
2. After tests pass on a push to `main`, the workflow builds the Docker image and pushes `latest` and `v<run_number>` tags to GitHub Container Registry (GHCR).
3. The workflow updates the app image tag in `k8s/deployment.yaml` on the `deploy` branch.
4. Argo CD monitors that branch and folder. It detects the manifest change and syncs the desired app version to Kubernetes.
5. Kubernetes runs two app replicas, exposes the app through a NodePort Service, and checks app health with readiness and liveness probes.

**In one sentence:** GitHub Actions builds and publishes the release; Argo CD deploys the Git-declared release to Kubernetes.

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
docker compose up --build
```

Open [http://localhost:3001](http://localhost:3001). The Compose file supplies the local database settings; no `.env` file is needed for this setup.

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
Pull request or push to main
          │
          ▼
GitHub Actions: install dependencies → run tests
          │ tests pass; push to main only
          ▼
Build Docker image → push latest and v<run_number> tags to GHCR
          │
          ▼
Update image tag in k8s/deployment.yaml on deploy branch
          │
          ▼
Argo CD watches deploy:k8s → syncs manifests to Kubernetes
          │
          ▼
Kubernetes runs the app and PostgreSQL
```

**Important:** pull requests run the tests, but do not publish an image or deploy. The Docker build, GHCR publish, and `deploy`-branch update happen only on pushes to `main`, after the test job passes.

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

## Quick presentation walkthrough

1. Start the local demo with `docker compose up --build` and open `http://localhost:3001`.
2. Point out the candidate cards, vote totals, progress bars, and refresh button.
3. Cast a vote and show the updated total. The browser stores a voter token; the API records it in PostgreSQL.
4. Explain that the database's unique constraint is the final duplicate-vote safeguard. The browser UI alone is not the security boundary.
5. Show the pipeline: tests run first; a push to `main` builds and publishes the Docker image; its new tag is committed to the `deploy` branch; Argo CD syncs that Git state to Kubernetes.

This is a DevOps demonstration, not an election-grade voting system: the browser token is not verified identity. Use managed secrets and a managed database for a production deployment.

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
