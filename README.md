# Budget Balancer

Budget tracking application with C# backend and React frontend.

## Prerequisites

- **Node.js & npm**: [Download and install](https://nodejs.org/) (LTS version recommended)
- **.NET SDK 11.0+**: [Download and install](https://dotnet.microsoft.com/download)

Verify installations:
```bash
node --version
npm --version
dotnet --version
```

## Quick Start

Run both server and client with one command:
```bash
./start.sh
```

This builds both projects and starts them on the host network.

## Manual Setup

### Backend (server)

1. Navigate to `server/` directory
2. Install dependencies:
   ```bash
   dotnet restore
   ```
3. Create database:
   ```bash
   dotnet ef database update
   ```
   This creates `db/budget.db` inside the `server/` directory
4. Run server:
   ```bash
   dotnet run
   ```

### Frontend (client)

1. Navigate to `client/` directory
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run dev server:
   ```bash
   npm run dev
   ```

## Database Location

The SQLite database lives in `server/db/`, along with the `-wal`/`-shm` sidecars SQLite creates while a connection is open. The whole directory is gitignored - each user creates their own local database via migrations.

Stop the server with Ctrl-C rather than killing it: shutdown checkpoints the write-ahead log back into `budget.db` and closes the connection pool, which is what lets SQLite delete the sidecar files. They also persist for as long as any other client (e.g. DB Browser for SQLite) holds the database open.

## Deployment

Production runs as a single Docker container: the server serves the API under `/api` and the built client from `wwwroot`. Pushing to `main` runs lint, tests and a server build on GitHub, then the self-hosted runner on the server rebuilds and restarts the container (`.github/workflows/deploy.yml`).

The database lives on the host at `/srv/budget-balancer/data` (override with `BUDGET_DATA_DIR`), mounted into the container at `/data`. The container is bound to `127.0.0.1:5102`; Tailscale serves it to the tailnet.

### One-time server setup

1. Install Docker Engine and the Compose plugin.
2. Install a GitHub Actions runner (repo Settings → Actions → Runners → New self-hosted runner, Linux), then run it as a service and give it Docker access:
   ```bash
   sudo ./svc.sh install <runner-user> && sudo ./svc.sh start
   sudo usermod -aG docker <runner-user>   # then restart the runner service
   ```
3. Copy your local database to the server (from this repo, on your machine):
   ```bash
   scripts/migrate-db.sh user@server
   ```
   If the server already has a database, `FORCE=1 scripts/migrate-db.sh user@server` keeps it as `budget.db.replaced-<timestamp>` and swaps yours in.
4. Push to `main` (or run the workflow manually) to deploy.
5. Expose it on the tailnet:
   ```bash
   tailscale serve --bg --https 8443 http://127.0.0.1:5102
   ```
   The app is then at `https://<hostname>.<tailnet>.ts.net:8443`. (`sudo tailscale set --operator=$USER` once lets you run `tailscale serve` without sudo.)

### Backups

The `backup` service in `docker-compose.yml` takes a weekly, gzipped snapshot of the database into `/srv/budget-balancer/backups` (override with `BUDGET_BACKUP_DIR`). It checks every 12 hours and backs up whenever the newest snapshot is 7 or more days old, so a week missed while the server was off is made up on the next start. It keeps the 12 most recent snapshots plus the first one from each of the last 12 months. Each snapshot is integrity-checked before it is kept.

The backups directory must be writable by UID 1654. Create it once with:
```bash
docker run --rm -v /srv/budget-balancer:/srv busybox sh -c "mkdir -p /srv/backups && chown 1654:1654 /srv/backups"
```

To restore, stop the app, unzip a snapshot over the database, and start it again:
```bash
docker stop budget-balancer
docker run --rm -v /srv/budget-balancer:/srv busybox sh -c \
  "gunzip -c /srv/backups/budget-YYYY-MM-DD.db.gz > /srv/data/budget.db && rm -f /srv/data/budget.db-wal /srv/data/budget.db-shm && chown 1654:1654 /srv/data/budget.db"
docker start budget-balancer
```
