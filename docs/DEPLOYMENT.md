# Deployment — Debian 12 (Beelink SER6 mini-pc)

Target produksi sesuai arsitektur lapangan: mini-pc 8GB RAM / 4 CPU menjalankan
seluruh stack via Docker Compose, berada di VLAN yang sama dengan sensor IoT
(EMQX:1883) dan TV Android (app:3000 + EMQX WS:8083).

## 1. Persiapan host

```bash
# Docker Engine + Compose plugin (Debian 12)
sudo apt update && sudo apt install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/debian/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/debian bookworm stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt update && sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker $USER   # logout/login ulang
```

## 2. Konfigurasi

```bash
git clone <repo> angkasapura-display && cd angkasapura-display
cp .env.example .env             # isi kredensial produksi
cp deploy/emqx/auth-bootstrap.csv.example deploy/emqx/auth-bootstrap.csv
#   → isi password asli (user svc-ingest, iot, tv) — file ini di-gitignore
```

Nilai `.env` yang wajib diganti di produksi:

| Variabel | Keterangan |
|---|---|
| `POSTGRES_PASSWORD` | password DB |
| `MQTT_*_PASSWORD` | password user `svc-ingest`, `iot`, `tv` (harus = auth-bootstrap.csv) |
| `INGEST_HTTP_TOKEN` | token HTTP ingest (boleh kosong untuk menonaktifkan) |
| `DISPLAY_DD06_TOKEN` / `DISPLAY_DD07_TOKEN` / `DISPLAY_DD08_TOKEN` | token URL kiosk per TV (jika tidak di-set: `dev-token-dd06`/`dd07`/`dd08`) |
| `NEXT_PUBLIC_MQTT_WS_URL` | opsional; default `ws://<hostname-tv>:8083/mqtt` otomatis |

## 3. Jalankan

```bash
docker compose build
docker compose up -d                 # postgres + emqx + app + worker
docker compose logs -f               # pantau boot pertama

# Seed data awal (reset + isi bandara, zona, sensor, display)
docker compose run --rm app bun prisma/seed.ts

# (opsional) simulator untuk demo sebelum sensor asli
docker compose --profile sim up -d simulator
```

`app` otomatis menjalankan `prisma migrate deploy` saat start.

## 4. Firewall (nftables)

Paparkan hanya yang diperlukan ke VLAN:

```bash
sudo nft add table inet filter 2>/dev/null || true
# izinkan dari VLAN: 3000/tcp (TV), 1883/tcp (sensor), 8083/tcp (TV WS)
# dashboard EMQX 18083 TIDAK dipublikasikan (bind 127.0.0.1 di compose)
```

Postgres terikat ke `127.0.0.1:15432` (hindari bentrok postgres lokal; tidak
diekspos ke LAN). Dashboard EMQX terikat `127.0.0.1:18083` — akses via SSH
tunnel: `ssh -L 18083:127.0.0.1:18083 user@mini-pc`.

## 5. TV / Fully Kiosk

Kiosk URL per TV (masukkan ke Fully Kiosk Browser Lock, start on boot):

```
http://<mini-pc>:3000/tv/DD.06?token=<DISPLAY_DD06_TOKEN>   # TV Pria–Difabel
http://<mini-pc>:3000/tv/DD.07?token=<DISPLAY_DD07_TOKEN>   # TV Wanita–Nursery
http://<mini-pc>:3000/tv/DD.08?token=<DISPLAY_DD08_TOKEN>   # Board gabungan (opsional)
```

Rekomendasi Fully Kiosk: Web Content Settings → aktifkan "Keep screen on",
"Auto-restart app" — **jangan** aktifkan reload berkala; aplikasi self-healing
tanpa reload. TV harus locked portrait 1080×1920.

## 6. Operasional

| Kebutuhan | Perintah |
|---|---|
| Status service | `docker compose ps` |
| Health aplikasi | `curl http://localhost:3000/api/health` |
| Log ingest | `docker compose logs -f worker` |
| Backup DB | `docker compose exec postgres pg_dump -U asdp angkasapura_display > backup.sql` |
| Update aplikasi | `git pull && docker compose build && docker compose up -d` |
| Update kredensial EMQX | edit `auth-bootstrap.csv` → `docker compose restart emqx` (bootstrap hanya berlaku untuk user baru) |

Perubahan konfigurasi display (slot kartu, label, nearest, menit jalan) dilakukan
via database (tabel `Display`, `DisplaySlot`, `NearestLink`) — tidak perlu deploy
ulang; snapshot MQTT terpublikasi ulang otomatis saat worker restart, atau
`docker compose restart worker`.

## 7. Smoke test pasca-deploy

```bash
docker compose exec app bun scripts/smoke-mqtt.ts   # dari dalam jaringan compose
# atau dari host dev: APP_BASE_URL=http://localhost:3000 bun scripts/smoke-mqtt.ts
```

Enam pemeriksaan: authn menolak kredensial asing, `iot` tidak menerima snapshot,
`tv` tidak bisa publish, retained snapshot sampai ke TV, HTTP ingest diterima,
worker mempublikasikan snapshot terbaru.
