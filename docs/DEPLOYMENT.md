# Deployment — Debian (PM2 + EMQX docker, TANPA database)

Deploy produksi di VM `192.168.100.124` (LAN) / `100.107.164.29` (Tailscale),
user `linuxuser`, repo di `/opt/angkasapura-display`.

Arsitektur: **EMQX (docker) = penyimpan state (retained)** · **PM2** menjalankan
`asdp-app` (Next.js) dan `asdp-aggregator` (in-memory, tanpa DB) · **tidak ada
PostgreSQL, tidak ada worker DB**.

## 1. Komponen di host

| Komponen | Cara |
|---|---|
| Node.js 22 + Bun (`/usr/bin/bun`) | runtime app & aggregator |
| PM2 | `pm2 startup systemd` + `pm2 save` (auto-start saat boot) |
| Docker | **hanya** container `emqx` dari `docker-compose.yml` |

## 2. Site config (per mesin)

```bash
sudo mkdir -p /etc/angkasapura-display
sudo cp config/site.example.json /etc/angkasapura-display/site.json
sudo nano /etc/angkasapura-display/site.json     # sesuaikan zona, device, display, token
bun run config:check                              # validasi (SITE_CONFIG_PATH=/etc/angkasapura-display/site.json)
```

Isi: `site` (nama bandara/tagline), `zones` (kind, label, daftar alamat stall
`"deviceId:label"` + urinal), `displays` (kode, token, header, slot kartu,
nearest kiri/kanan + menit). **Satu file yang sama** dipakai app (token kiosk),
aggregator (agregasi), dan simulator. Edit file → restart aggregator saja
(`pm2 restart asdp-aggregator`); app membaca per-request (tanpa rebuild).

## 3. Kode & build

```bash
cd /opt/angkasapura-display
git pull
bun install && git checkout -- bun.lock   # lockfile bisa berubah karena platform — restore agar pull berikutnya mulus
bun run build
```

## 4. Kredensial (`.env` VM + `deploy/emqx/auth-bootstrap.csv`)

- `.env`: `MQTT_INGEST_URL`, `MQTT_INGEST_USERNAME/PASSWORD`, `MQTT_TV_*`,
  `MQTT_IOT_*`, `MQTT_WS_PORT`, `ZONE_STALE_MS` (opsional `SITE_CONFIG_PATH`).
- `deploy/emqx/auth-bootstrap.csv`: user `svc-ingest` (aggregator), `iot`
  (sensor), `tv` (TV) — password sama dengan `.env`. Bootstrap hanya untuk
  user baru; rotasi via dashboard untuk user yang sudah ada.

## 5. EMQX (docker)

```bash
cd /opt/angkasapura-display
docker compose up -d emqx
```

Port: `1883` & `8083` di LAN; dashboard `127.0.0.1:18083` (akses remote:
`ssh -L 18083:127.0.0.1:18083 linuxuser@<vm>` → http://localhost:18083).

## 6. PM2 (app + aggregator)

```bash
cd /opt/angkasapura-display
mkdir -p logs
pm2 start ecosystem.config.cjs      # asdp-app (PORT 3001) + asdp-aggregator (bun)
pm2 save
pm2 startup systemd -u linuxuser --hp /home/linuxuser   # sekali + sudo
```

Operasional: `pm2 status` · `pm2 logs asdp-aggregator` · `pm2 logs asdp-app` ·
`pm2 restart asdp-app asdp-aggregator`.

> PORT 3001 karena port 3000 dipegang proses lain di VM ini; ubah `PORT` di
> `ecosystem.config.cjs` bila 3000 tersedia.

## 7. Kiosk TV (Fully Kiosk)

```
http://<mini-pc>:3001/tv/DD.06?token=<token DD.06>
http://<mini-pc>:3001/tv/DD.07?token=<token DD.07>
http://<mini-pc>:3001/tv/DD.08?token=<token DD.08>
```

Token ada di `site.json`. TV cukup subscribe retained `display/{code}` via
WebSocket EMQX — tidak ada polling API. Saat broker mati, layar mempertahankan
data terakhir (dot amber); setelah broker hidup, retained langsung masuk.

## 8. Acceptance & operasional

```bash
cd /opt/angkasapura-display
curl localhost:3001/api/health
bun scripts/smoke-mqtt.ts        # 8 pemeriksaan (authn, ACL, pipeline retained, recovery, heartbeat)
bun run sim                      # opsional: simulator device (demo)
```

- Uji pemulihan: `pm2 restart asdp-aggregator` → TV tetap menampilkan data
  (retained device diputar ulang ke aggregator, snapshot dipublish ulang);
  `docker compose restart emqx` → dot TV amber lalu hijau saat retained masuk.
- Tidak ada backup DB (tidak ada DB). State “tersimpan” sebagai retained di
  volume docker `angkasapura-display_emqx-data`.
- Perubahan konfigurasi: edit `/etc/angkasapura-display/site.json` →
  `pm2 restart asdp-aggregator` (untuk TV yang sudah terbuka tidak perlu
  reload — snapshot baru langsung datang; app membaca file per request).
