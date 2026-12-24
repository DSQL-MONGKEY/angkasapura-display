# ANGKASAPURA DISPLAY

Signage telemetri **smart toilet** untuk bandara Angkasapura — ditampilkan di
Panasonic Android TV 55" **portrait** via Fully Kiosk Browser Lock. Data
realtime dari sensor IoT masuk melalui broker **EMQX (MQTT)**; saat koneksi
WebSocket MQTT putus, TV otomatis fallback ke REST API tanpa reload halaman.

![signage](docs/reference/signage-reference.png)

## Fitur

- **Replika desain referensi** — kanvas tetap 1080×1920 yang di-scale ke
  viewport (pixel-perfect di TV, kebal quirk viewport Android TV).
- **Realtime tanpa reload** — snapshot derived di-publikasikan retained ke
  `angkasapura/v1/display/{code}`; pesan MQTT → cache React Query → animasi
  count-up/pulse halus.
- **Fallback otomatis** — WebSocket putus → polling `GET /api/display/[code]`
  tiap 5s; pulih → MQTT lagi. Dot status kecil: 🟢 MQTT live / 🟠 fallback / 🔴 connecting.
- **Anti burn-in** — drift gradient 60s yang nyaris tak terlihat.
- **Data basi terdeteksi** — zona tanpa telemetry > 5 menit ditampilkan amber.
- **Layout tailored per TV** — slot kartu dikonfigurasi via DB
  (`DisplaySlot`): DD.06 = Pria+Difabel, DD.07 = Wanita+Nursery,
  DD.08 = Gabungan (Pria+Wanita+3 fasilitas, persis komposisi referensi),
  plus kartu "Toilet Terdekat" kiri/kanan per lokasi TV.
- **Moving gradient** — latar dua lapis composited transform (48s + 36s,
  tanpa repaint) yang aman untuk GPU Android TV; hormat
  `prefers-reduced-motion`.
- **Responsif tiga komposisi** — portrait TV 1080×1920 (replika utuh),
  landscape 1920×1080 (laptop/16:9, ikon diperbesar), dan compact 540×1200
  (ponsel/portrait kecil, ikon relatif lebih besar) — semuanya pas 1 viewport
  tanpa scroll; versi TV tidak tersentuh penyesuaian responsif.

## Tech Stack

Next.js 16 (monolith, Turbopack) · React 19 · TailwindCSS 4 · TypeScript ·
Prisma 7 + PostgreSQL 16 · MQTT (EMQX 5.8, MQTT.js) · React Query v5 ·
Zod v4 · Bun · Docker Compose.

## Arsitektur

```
Sensor Node ──MQTT──▶ EMQX:1883 (docker) ──▶ ingest worker (PM2 + bun)
                                             │ zod validate → Prisma → Postgres (native)
                                             ▼
                                publish retained: angkasapura/v1/display/{code}
                                     │        ▲
HTTP ingest / webhook ───────────────┘────────┘ (shared snapshot publisher)
                                     │
TV Fully Kiosk ◀──ws://emqx:8083/mqtt┘
   └─ WS putus ▶ React Query polling /api/display/[code] (5s)
```

Produksi: PM2 (app + worker) + PostgreSQL native + EMQX docker di
`192.168.100.124`. Deploy: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)

## Quickstart (dev)

```bash
bun install
docker compose up -d postgres emqx   # atau: docker compose up -d
bun run db:migrate                   # prisma migrate dev
bun run db:seed                      # reset + isi bandara/zona/sensor/display
bun run worker                       # ingest MQTT (terminal 1)
bun run sim                          # simulator sensor (terminal 2)
bun run dev                          # http://localhost:3000 (terminal 3)
```

> Kontrak lengkap untuk tim firmware: [`docs/IOT-INTEGRATION.md`](docs/IOT-INTEGRATION.md)

URL kiosk (token default dev):

```
http://localhost:3000/tv/DD.06?token=dev-token-dd06   # Pria + Difabel
http://localhost:3000/tv/DD.07?token=dev-token-dd07   # Wanita + Nursery
http://localhost:3000/tv/DD.08?token=dev-token-dd08   # Gabungan (persis referensi)
http://localhost:3000/preview                          # mock statis (loop visual)
```

Catatan lokal Mac: compose memetakan Postgres ke `127.0.0.1:15432` agar tidak
bentrok postgres Homebrew di 5432.

## Scripts

| Perintah | Fungsi |
|---|---|
| `bun run dev` | Next dev server (Turbopack) |
| `bun run build` / `bun start` | build & production server |
| `bun run worker` | ingest worker: telemetry → DB → snapshot retained |
| `bun run sim` | simulator sensor node (8 perangkat seed) |
| `bun scripts/smoke-mqtt.ts` | acceptance test: authn, ACL, retained, pipeline |
| `bun run db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma |
| `bun run fonts` | unduh ulang Poppins latin ke `src/fonts` |
| `bun run typecheck` / `lint` | TypeScript & ESLint |

## Struktur

```
src/app/            route kiosk /tv/[code], /preview, api/{display,health,ingest}
src/components/display/   KioskStage, DisplayView, ikon SVG custom, AnimatedNumber
src/domain/         snapshot & telemetry schemas (zod) — sumber kontrak tunggal
src/usecases/       buildDisplaySnapshot, processTelemetry (murni data layer)
src/infra/mqtt/     topik & parser
worker/ingest.ts    MQTT subscribe → Prisma → publish retained (debounce 250ms)
prisma/             schema + seed (bandara, zona, sensor, display DD.06/DD.07)
scripts/            fetch-fonts, simulator, smoke-mqtt
deploy/emqx/        emqx.conf, acl.conf (EMQX 5), auth-bootstrap.csv (gitignored)
docs/               IOT-INTEGRATION.md, DEPLOYMENT.md, reference/*.png
```

## Keamanan ringkas

- EMQX: authn built-in DB (bootstrap CSV), file-ACL deny-all default;
  `iot` publish-only, `tv` subscribe-only, `svc-ingest` superuser internal.
- URL kiosk & REST fallback dijaga token per display (`Display.token`).
- Dashboard EMQX & Postgres hanya bind `127.0.0.1`.
- Font self-hosted; app berjalan penuh offline di VLAN bandara.

## Rencana optimasi lanjutan (F6)

- Per-stall detail view ala referensi lama (deretan ikon kubikel) — data per
  stall sudah tersimpan.
- Penyetelan gradient latar & ikon bayi agar makin presisi terhadap referensi.
- Telemetri perangkat (battery/RSSI) untuk ops dashboard.
