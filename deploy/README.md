# Deploying

Development runs in the local environment (`./start.sh`). Production is a Docker host: it builds this repo's
`Dockerfile` from GitHub `main`, or runs an image built from it, and supplies the settings when the container starts.
It's the same image `./start.sh` builds locally. The database is a second container: on a host that only builds
Dockerfiles, it is built once from `deploy/db/Dockerfile` and stays as it is between releases.

```
local environment (./start.sh) ──push──▶ GitHub main ──build Dockerfile──────────────▶ site container (every release)
                                                     └─build deploy/db/Dockerfile────▶ db container (once)
```

Required settings, the panel's fields, what the host must provide and troubleshooting: "Server hosting" in the [site README](../README.md#server-hosting).
Before trying a new host, `./scripts/check-image.sh` builds both images and starts them the way hosts do.

## Release

The host deploys every push to `main` by itself (Ewan, 2026-12-10): pushing `main` is the release. Migrations apply
when the new container starts, so the backup comes before the push.

1. **Rehearse:** `./start.sh` runs the production image against the local database, and `./scripts/check-image.sh` starts it the way a host does.
2. **Back up the live site** before pushing: admin → «Резервные копии» → make a backup, then download it. Migrations can't be undone.
3. **Merge, bump the version and push once.** Merge every branch into `main` (an assistant asked for a release merges all of them, `claude/*` included), bump the version (shown in the footer) and commit, then push `main` in one go, so the host builds one release, not two:
   ```bash
   npm run version:patch        # or version:minor / version:major
   git commit -am "Release $(node -p 'require("./package.json").version')"
   git push
   ```
   Leave the database container alone: rebuild it only when `deploy/db/Dockerfile` changes.
4. **Check** in the host's panel that the build finished, then that the footer shows the new version.

**Rollback:** redeploy the previous build in the host's panel. If the release changed the database, restore the step 2 backup from the admin.

On a hosting platform, make backups from the admin (`pg_dump` is inside the image). The Terminal scripts in `scripts/`
work through `docker compose` on a machine you control (see `BACKUP.md`).

## Self-hosted alternative: one server with Docker Compose (not in use)

The other files in this folder run everything on one server you control: the site, PostgreSQL 16 and Caddy, which gets
a free HTTPS certificate. Uploads, backups and the database live in the persistent Docker volumes `deploy_media`, `deploy_backup` and `deploy_db`,
mounted at `/data/media`, `/data/backup` and `/data/db` (see the site README "Where the data is kept"). Nightly backups: `scripts/schedule-backup.sh on --prod` (see `BACKUP.md`).
`docker-compose.behind-proxy.yml` is the same without Caddy, for a server that already has its own proxy and HTTPS.

Get the code onto the server (`git clone`), then:

```bash
cp deploy/.env.example deploy/.env    # fill in; use `openssl rand -hex 32` for the two secrets
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
```

Open `https://<SITE_DOMAIN>/admin` and create the first editor account straight away.

**Updating:** `git pull`, then the same `up -d --build`. Database migrations apply on start.
A server set up before 2026-11-08 keeps its database in the volume `deploy_pgdata` and backups in `deploy/backups/`: after `git pull` and before `up`, run `scripts/move-data.sh --prod` once, or the site starts empty.
Then free the disk, because leftovers from rebuilds can fill it and stop PostgreSQL (volumes are not touched):

```bash
docker image prune -f && docker builder prune -f
```

**Before a domain exists:** use `SITE_DOMAIN=<server-ip>.sslip.io` (free wildcard DNS) so HTTPS works on the bare IP.
