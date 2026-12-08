# Production on a single VPS (Infomaniak VPS Lite) — multi-tenant

One small Linux VPS hosts several Repair Cafés. Each café ("tenant") is a fully separate
Docker Compose project — its own PostgreSQL, API, web container and photo storage — and a
single shared Caddy terminates TLS and routes by hostname.

```
                 ┌─────────────── edge network ───────────────┐
Internet ─443─▶  │ Caddy ─▶ turbenthal-web ─▶ api ─▶ postgres │  (project: turbenthal)
                 │       ─▶ seuzach-web    ─▶ api ─▶ postgres │  (project: seuzach)
                 └────────────────────────────────────────────┘
```

Tenants today: `turbenthal.rctrepairs.ch`, `seuzach.rctrepairs.ch`. The bare domain redirects to Turbenthal.

Sizing: VPS Lite 2 vCPU / 4 GB is enough for two tenants (each stack idles at ~250 MB).

## Files

| Path | Purpose |
|---|---|
| `caddy/` | Shared reverse proxy (compose + Caddyfile, one block per tenant) |
| `tenant/docker-compose.yml` | Generic per-tenant stack; parametrised by `tenants/<name>.env` |
| `tenants/example.env` | Template. Real `*.env` files hold secrets and are git-ignored |
| `scripts/server-setup.sh` | One-time VPS preparation (Docker, ufw, unattended-upgrades, `edge` network, clone) |
| `scripts/new-tenant.sh` | Generates a tenant env file with random secrets and prints DNS/Caddy steps |
| `scripts/deploy.sh <tenant> [--build]` | Pull (or build) images, run Prisma migrations, start/refresh |
| `scripts/deploy-all.sh` | Same for every tenant |
| `scripts/seed-admin.sh <tenant>` | Creates the first ADMIN user (forced password change) |
| `scripts/backup.sh` / `restore.sh` | Nightly `pg_dump` + storage tar per tenant; optional rclone off-site sync |

## Connecting to the VPS

Host `83.228.217.85`, user `debian`, key `repair-sshkey` (on Paul's Mac; never commit it).

```bash
ssh -i ~/.ssh/repair-sshkey debian@83.228.217.85
```

Optional shortcut in `~/.ssh/config`, then just `ssh rctrepairs`:

```
Host rctrepairs
    HostName 83.228.217.85
    User debian
    IdentityFile ~/.ssh/repair-sshkey
```

The checkout lives in `/srv/repair-platform` and is owned by root, so use `sudo` for `git pull`,
the scripts and editing `infra/vps/tenants/*.env`.

## First-time setup

```bash
# on the VPS, as root
curl -fsSL https://raw.githubusercontent.com/PaulShadwell/repair-platform/main/infra/vps/scripts/server-setup.sh | bash
cd /srv/repair-platform/infra/vps

# DNS: A records for turbenthal.rctrepairs.ch and seuzach.rctrepairs.ch → VPS IP (before starting Caddy)
(cd caddy && docker compose up -d)

# if the GHCR packages are private:
docker login ghcr.io -u PaulShadwell      # PAT with read:packages

scripts/new-tenant.sh turbenthal turbenthal.rctrepairs.ch
scripts/deploy.sh turbenthal
scripts/seed-admin.sh turbenthal

scripts/new-tenant.sh seuzach seuzach.rctrepairs.ch
scripts/deploy.sh seuzach
scripts/seed-admin.sh seuzach

# nightly backups: server-setup.sh installs cron and schedules backup.sh at 03:30 (root's crontab)
sudo crontab -l                      # should list the backup.sh line
```

## Migrating the existing Turbenthal data from the k3s cluster

```bash
# on the old side (kubectl context of the home cluster)
kubectl -n repair-platform exec deploy/repair-platform-postgres -- sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > turbenthal.dump
kubectl -n repair-platform exec deploy/repair-platform-api -- tar -czf - -C /app storage > turbenthal-storage.tgz

# copy both to the VPS, then
scripts/restore.sh turbenthal turbenthal.dump turbenthal-storage.tgz
```

Then re-pair the print agents on the POS laptops against `https://turbenthal.rctrepairs.ch` (no `/api`; the agent adds it)
(pairing codes are stored in the migrated database, so existing pairings survive if the agent URL is updated).

## Updating

`git push` to `main` builds new images via GitHub Actions. On the VPS:

```bash
cd /srv/repair-platform && sudo git pull          # always first: brings new compose files and env settings
sudo infra/vps/scripts/deploy-all.sh              # or deploy.sh <tenant> to roll out one café first
```

`deploy.sh` does not pull the repo itself. Skipping `git pull` gives you new images running with the
old compose file, so any newly added environment variable (e.g. `ANTHROPIC_API_KEY`) never reaches the containers.

Pin `IMAGE_TAG=<short-sha>` in a tenant env file to hold a café on a known version.

## Operations notes

- **Backups**: nightly at 03:30 into `/srv/backups`, 14 days retained, log in `/var/log/repair-backup.log`
  (ends with `backup finished`, or `backup finished WITH ERRORS: <tenant>`). VPS Lite has no included
  backups, so set up the off-site copy below.
- **OS patches**: unattended-upgrades is enabled; reboot monthly. Containers restart automatically.
- **Image updates**: `deploy-all.sh` is the only way images change; nothing auto-pulls.
- **Logs**: `COMPOSE_PROJECT_NAME=turbenthal docker compose -f tenant/docker-compose.yml --env-file tenants/turbenthal.env logs -f api`
- **Adding a café**: `new-tenant.sh`, DNS, Caddyfile block, `deploy.sh`, `seed-admin.sh` — about ten minutes.
- **Auto-translation (DE↔EN)** of Item description / Problem uses Claude Haiku. Set `ANTHROPIC_API_KEY`
  (and optionally `TRANSLATION_MODEL`) in each tenant env file; without a key the translation line is hidden.
  Check it reached the container with `... exec api printenv ANTHROPIC_API_KEY | cut -c1-12`; API errors show
  in the api logs as `[translation] ...` lines.
- **Branding per café**: logo and app name are stored in each tenant's database (`SiteSetting`), set via the Settings tab.

## Off-site backups

`backup.sh` copies `/srv/backups` to a remote with rclone after each run when `RCLONE_REMOTE` is set.
It uses `rclone sync`, so the remote mirrors the local folder, including the 14-day clean-up.

1. Create the storage: an Infomaniak **Swiss Backup** space with one device of type *Server*
   (Infomaniak then e-mails a ready-made rclone config), or any other rclone target (kDrive via WebDAV, S3 ...).
2. Put the config where root's rclone finds it and protect it:

   ```bash
   sudo mkdir -p /root/.config/rclone
   sudo nano /root/.config/rclone/rclone.conf     # paste the config, fill in the password
   sudo chmod 600 /root/.config/rclone/rclone.conf
   sudo rclone lsd <remote-name>:                 # must list without an error
   ```
3. Tell the backup script to use it, then test:

   ```bash
   echo 'RCLONE_REMOTE=<remote-name>:repair-backups' | sudo tee /etc/default/repair-backup
   sudo infra/vps/scripts/backup.sh
   sudo rclone ls <remote-name>:repair-backups    # the same files as in /srv/backups
   ```

The dumps contain customer names and phone numbers. To store them encrypted, add an rclone `crypt`
remote on top of the storage remote and point `RCLONE_REMOTE` at the crypt remote; keep its password
somewhere other than this server, or the backups cannot be read after a total loss.

Restore from off-site: `rclone copy <remote-name>:repair-backups /srv/backups`, then `scripts/restore.sh`.
