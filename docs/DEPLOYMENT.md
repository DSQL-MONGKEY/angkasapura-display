# Deployment — Debian 12 mini-pc (PM2 + Postgres native + EMQX docker)

Deploy produksi terpasang di VM `192.168.100.124` (user `linuxuser`, repo di
`/opt/angkasapura-display`). Arsitektur proses: **PM2** menjalankan app Next.js
dan ingest worker; **PostgreSQL native** di host; **EMQX** tetap di Docker
(config dari repo).

## 1. Stack di host

| Komponen | Cara | Status service |
|---|---|---|
| Node.js 22 | apt/NodeSource | — |
| Bun | installer resmi (`/usr/bin/bun`) | — |
| PM2 6 | npm -g | `pm2 startup systemd` + `pm2 save` → auto-start saat boot |
| PostgreSQL 17 | apt native | `systemctl is-active postgresql` |
| Docker 29 | get.docker.com | EMQX container `--restart unless-stopped` |

## 2. Database native

```bash
sudo -u postgres psql -c "CREATE ROLE asdp LOGIN PASSWORD '<pw>'"
sudo -u postgres createdb -O asdp angkasapura_display
```

`DATABASE_URL` menunjuk `localhost:5432` (listen 127.0.0.1, tidak diekspos LAN).

## 3. Kode & build

```bash
cd /opt/angkasapura-display
git stash push -m vm-local && git pull && git stash drop   # buang churn lokal dulu
bun install                      # JANGAN --frozen-lockfile di VM: bun.lock bisa
git checkout -- bun.lock         # berubah karena resolusi platform linux —
                                 # restore lock kanonik agar pull berikutnya mulus
bun run db:generate
bun run build
bun run db:deploy    # prisma migrate deploy
bun run db:seed      # sekali di awal (reset + data awal)
```

## 4. Kredensial

`/opt/angkasapura-display/.env` (chmod 600, tidak pernah di-commit):
DATABASE_URL, password EMQX (`MQTT_*`), `INGEST_HTTP_TOKEN`, dan token kiosk
`DISPLAY_DD06_TOKEN` / `DD07` / `DD08`. Generate dengan
`openssl rand -hex 16`. File `deploy/emqx/auth-bootstrap.csv` memakai password
EMQX yang sama; bootstrap hanya berlaku untuk user baru — ganti via dashboard
untuk rotasi.

## 5. EMQX (docker)

```bash
cd /opt/angkasapura-display
docker compose up -d emqx
```

Port: `1883` (sensor) & `8083` (TV WebSocket) di-expose ke LAN;
dashboard `18083` hanya `127.0.0.1`.

## 6. PM2

```bash
cd /opt/angkasapura-display
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup systemd -u linuxuser --hp /home/linuxuser   # jalankan sekali + sudo
pm2 save
```

| Proses | Fungsi |
|---|---|
| `asdp-app` | `next start`, **PORT=3001** (lihat catatan port di bawah) |
| `asdp-worker` | ingest MQTT → DB → publish retained snapshot (bun) |

Operasional: `pm2 status` · `pm2 logs asdp-worker` · `pm2 restart asdp-app`.

> **Catatan port**: app berjalan di **3001** karena port 3000 dipegang proses
> `next-server` v16.2.2 (orphan 5 hari, di luar PM2) milik pemilik VM. Setelah
> 3000 dibebaskan: ubah `PORT` di `ecosystem.config.cjs` → `pm2 restart asdp-app`.

## 7. Kiosk TV (Fully Kiosk)

```
http://192.168.100.124:3001/tv/DD.06?token=<DD06>   # Pria–Difabel
http://192.168.100.124:3001/tv/DD.07?token=<DD07>   # Wanita–Nursery
http://192.168.100.124:3001/tv/DD.08?token=<DD08>   # Gabungan (referensi)
```

Token asli ada di `.env` VM. Set TV: lock portrait, start-on-boot — **tanpa**
auto-reload halaman (app self-healing).

## 8. Acceptance & operasional

```bash
cd /opt/angkasapura-display
curl localhost:3001/api/health
APP_BASE_URL=http://localhost:3001 bun scripts/smoke-mqtt.ts   # harus 6/6
```

Backup DB: `sudo -u postgres pg_dump angkasapura_display > backup.sql`.
Update versi: `git pull && bun install && bun run build && pm2 restart asdp-app`.

> Sampai sensor asli terpasang, seluruh zona tampil **amber** (status data basi
> — desain yang disengaja). Untuk demo, jalankan simulator: `bun run sim`.
