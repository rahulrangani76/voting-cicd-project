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

## CI/CD Flow

1. A developer pushes code or opens a pull request.
2. GitHub Actions installs dependencies with `npm install`.
3. Automated API tests run against `pg-mem`.
4. On a push to `main`, a Docker image is built after tests pass.
5. The image is published to GitHub Container Registry.
6. Kubernetes can pull and deploy the published image.

## Kubernetes Deployment

First update the image in `k8s/deployment.yaml`:

```yaml
image: ghcr.io/YOUR_GITHUB_USERNAME/cloudvote:latest
```

Edit the passwords in `k8s/secret.example.yaml`, then deploy:

```bash
kubectl apply -f k8s/secret.example.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/deployment.yaml
kubectl get pods
kubectl get services
```

For a production environment, use a managed PostgreSQL service instead of running PostgreSQL inside the same Kubernetes cluster. Store production secrets with a secret manager rather than committing them to Git.

## Database Design

`candidates` stores candidate details and cached vote totals. `voters` stores one unique browser token per vote and references the selected candidate. A PostgreSQL transaction inserts the voter record and increments the candidate count atomically. The unique constraint on `voter_token` prevents duplicate votes even during concurrent requests.

## Suggested LinkedIn Project Description

**CloudVote: End-to-End PostgreSQL CI/CD Voting Platform**

Built a full-stack voting application using Node.js, Express, PostgreSQL, Docker, GitHub Actions, and Kubernetes. Implemented PostgreSQL connection pooling, transaction-safe vote processing, database-level duplicate protection, automated API testing, container health checks, persistent storage, and a CI/CD pipeline that publishes tested images to GitHub Container Registry.

## Strong Next Improvements

- Add JWT authentication and role-based administration
- Use database migrations with Prisma, Knex, or Flyway
- Add Prometheus metrics and Grafana dashboards
- Add Trivy image scanning and SonarQube analysis
- Provision cloud infrastructure with Terraform
- Deploy through Argo CD using GitOps
