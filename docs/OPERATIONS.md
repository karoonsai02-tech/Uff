# AEVORA Operations, GitHub & Deployment Runbook

> **Architecture Principle:** GitHub is **only** our private source-code host and CI/CD pipeline. It is **not** the production social network server, database, or media host.

## 1. Private GitHub Repository Setup
1. Create a **Private** GitHub repository (for example, `your-org/aevora`).
2. Push this repository via the AI Studio **GitHub** action button or standard Git CLI.
3. In GitHub **Settings → General → Visibility**, confirm the repository is **Private**.
4. In GitHub **Settings → Branches**, protect `main`:
   - Require pull request reviews before merging.
   - Require status checks to pass (`Repository Security & Secret Hygiene`, `Backend`, `Android`, `Web App`).
   - Block force-pushes and branch deletion.
5. In GitHub **Settings → Code security and analysis**, enable **Secret scanning** and **Push protection**.
6. Never commit `.env`, `*.keystore`, `*.jks`, `google-services.json`, `data/`, `uploads/`, or database dumps. All user-uploaded photos and videos live exclusively in dedicated S3-compatible private object storage.

## 2. Local Development Stack (Backend, PostgreSQL, Redis, MinIO)
Prerequisites: Docker Compose v2, Node.js 22+, JDK 17 + Android SDK (API 35/36).

```bash
cp .env.example .env
cp backend/.env.example backend/.env
# Fill in local-only values in .env and backend/.env

docker compose -f infra/docker-compose.yml up -d postgres redis minio

cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

## 3. Independent Production Cloud Deployment
The backend deploys on **any** Docker-capable cloud host (VM, Cloud Run, Fly.io, ECS, Kubernetes) without depending on GitHub at runtime:

1. Build and push an immutable tagged container image from `backend/Dockerfile`:
   ```bash
   docker build -t registry.your-cloud.invalid/aevora-api:v0.1.0 backend/
   docker push registry.your-cloud.invalid/aevora-api:v0.1.0
   ```
2. Provision **managed PostgreSQL 16** (private VPC, TLS required) and **private S3-compatible object storage** (Cloudflare R2, AWS S3, or GCS) for all user-uploaded photos and videos.
3. Copy `infra/.env.production.example` to `infra/.env.production` on the server (or inject via your cloud secret manager) and populate all real secrets.
4. Run database migrations **after** confirming a fresh backup:
   ```bash
   cd backend && npx prisma migrate deploy
   ```
5. Start production services (Caddy TLS proxy + API + internal-only Redis):
   ```bash
   docker compose -f infra/docker-compose.prod.yml --env-file infra/.env.production up -d
   ```
6. Verify readiness:
   ```bash
   curl -fsS https://api.your-domain.invalid/api/v1/health/ready
   ```

## 4. Backup & Restore Drill Procedure
Use `infra/backup-restore.sh`:
```bash
# Nightly encrypted backup with SHA-256 checksum
DATABASE_URL="postgresql://..." ./infra/backup-restore.sh backup backups/aevora-$(date +%F).dump

# Isolated restore verification (refuses to overwrite primary DATABASE_URL)
./infra/backup-restore.sh verify-restore backups/aevora-YYYY-MM-DD.dump "postgresql://...isolated_verify_db"
```
Store backup archives in encrypted off-host object storage with strict retention limits. A backup is not considered verified until a restore drill succeeds against an isolated database.

## 5. Rollback Procedure
1. Update `AEVORA_API_IMAGE` in the production environment to the previous immutable image tag and re-run `docker compose -f infra/docker-compose.prod.yml --env-file infra/.env.production up -d api`.
2. Keep Prisma schema migrations backward-compatible (expand-and-contract) so rolling back the API container never breaks against the database.
3. Confirm `GET /api/v1/health/ready` returns HTTP `200` and inspect structured JSON logs for elevated error rates.
