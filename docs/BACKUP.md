# Backup & recovery

## What to back up
| Data | Where | How |
| --- | --- | --- |
| Database (users, tenants, progress, feedback, audit) | Postgres volume `pgdata` | `scripts/backup.sh` (nightly `pg_dump`) |
| Recordings, sheet music, audio | Cloudflare R2 | Enable R2 object versioning / lifecycle rules, or periodic `rclone sync` to a second bucket |
| Configuration | `.env`, `docker/nginx/certs` | Store securely in a password manager / secrets vault |

## Nightly database backup
```bash
crontab -e
15 3 * * * cd /opt/bell-piano && ./scripts/backup.sh >> /var/log/bellpiano-backup.log 2>&1
```
Environment options: `BACKUP_DIR` (default `/var/backups/bellpiano`), `BACKUP_KEEP_DAYS` (14), `BACKUP_S3_URI` + `BACKUP_S3_ENDPOINT` to copy each dump off-server (e.g. to an R2 bucket via the `aws` CLI).

## Restore
```bash
./scripts/restore.sh /var/backups/bellpiano/bellpiano-YYYYMMDDTHHMMSSZ.sql.gz
```
The script stops the app, recreates the database, loads the dump and restarts the app. Test a restore on a staging server at least quarterly.

## Disaster recovery (new server)
1. Provision a VPS, install Docker, clone the repo, restore `.env` and certificates.
2. `docker compose up -d db`, then run `restore.sh` with the latest dump.
3. `docker compose up -d`. R2 data is unaffected by server loss.
