# ANGKASAPURA DISPLAY

Signage telemetri **smart toilet** untuk bandara — ditampilkan di Android TV 55"
**portrait** via Fully Kiosk. Data realtime dari sensor IoT masuk lewat broker
**EMQX (MQTT retained)**; tidak ada database — broker adalah penyimpan state.
Desain mengikuti referensi `toilet-board` (ikon vector hasil trace, atmosphere
breathe + roaming light spots).

## Fitur

- **MQTT-only, tanpa DB** — sensor publish telemetry **retained**; aggregator
  in-memory (`asdp-aggregator`) menurunkan snapshot per-display dan
  mem-publish-nya retained; TV tipis cukup subscribe `display/{code}`.
- **Fallback berlapis** — WS putus → data terakhir tetap di layar (dot amber);
  reconnect → broker mengirim **retained** → pulih otomatis; reload saat broker
  mati → snapshot terakhir dari cache **localStorage**.
- **Replika desain referensi** — kanvas 720×1280 (TV) dengan Inter, glass cards,
  `bg-breathe` 7s + 2 roaming light spots; ikon inline SVG vector (`icons-data`,
  ter-trace potrace) — crisp di 8K.
- **Tiga komposisi responsif** — portrait TV 720×1280, landscape 1920×1080
  (laptop), compact 540×1200 (ponsel) — selalu 1 viewport tanpa scroll.
- **Tiga board** — DD.06 Pria+Difabel, DD.07 Wanita+Nursery, DD.08 Gabungan
  (persis referensi).
- **Config statis per mesin** (`site.json`) — satu kode untuk banyak mini-PC;
  zona/device/display/token didefinisikan di file.

## Tech Stack

Next.js 16 (monolith, Turbopack) · React 19 · TailwindCSS 4 · TypeScript ·
MQTT (EMQX 5.8, MQTT.js) · Zod v4 · Bun · PM2 · Docker (**hanya** untuk EMQX).

## Arsitektur

```
Sensor ──MQTT retained (telemetry + status/LWT)──▶ EMQX ◀── retained = state store
                                                      ▲
                      asdp-aggregator (PM2, in-memory) │ publish retained display/{code}
                                                      │
TV Fully Kiosk ◀──ws subscribe display/{code}─────────┘
  ├─ live: snapshot baru tiap perubahan
  ├─ WS putus: state terakhir tampil, dot amber
  ├─ reconnect: retained EMQX langsung masuk → pulih
  └─ reload saat broker mati: cache localStorage
```

- Kontrak firmware: [`docs/IOT-INTEGRATION.md`](docs/IOT-INTEGRATION.md)
- Deploy (PM2 + EMQX docker, tanpa DB): [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- Integrasi n8n + MQTT (Telegram flag → badge overlay): [`docs/N8N-INTEGRATION.md`](docs/N8N-INTEGRATION.md)

## Quickstart (dev)

```bash
bun install
cp config/site.example.json config/site.json   # site config dev
docker compose up -d emqx                       # hanya EMQX
bun run aggregator                              # in-memory aggregator (terminal 1)
bun run sim                                     # simulator device, publish retained (terminal 2)
bun run dev                                     # http://localhost:3000 (terminal 3)
```

URL kiosk (token default dev dari `config/site.example.json`):

```
http://localhost:3000/tv/DD.06?token=dev-token-dd06   # Pria + Difabel
http://localhost:3000/tv/DD.07?token=dev-token-dd07   # Wanita + Nursery
http://localhost:3000/tv/DD.08?token=dev-token-dd08   # Gabungan (persis referensi)
http://localhost:3000/preview                          # mock statis (loop visual)
```

## Scripts

| Perintah | Fungsi |
|---|---|
| `bun run dev` / `build` / `start` | Next.js |
| `bun run aggregator` | aggregator in-memory: device retained → snapshot retained per display |
| `bun run sim` | simulator device (publish retained dari `site.json`) |
| `bun run config:check` | validasi `site.json` (zona, slot, nearest, alamat stall) |
| `bun scripts/smoke-mqtt.ts` | acceptance: authn, ACL, retained delivery, pipeline, recovery, heartbeat |
| `bun run typecheck` / `lint` | TypeScript & ESLint |

## Site config (banyak mini-PC)

`/etc/angkasapura-display/site.json` (prod) atau `config/site.json` (dev):

```jsonc
{
  "site": { "code": "SHIA", "airportTitle": "Soekarno-Hatta", "airportSubtitle": "International Airport", "tagline": "Serving Excellence" },
  "zones": [
    { "id": "MALE", "kind": "MALE", "nameId": "Toilet Pria", "nameEn": "Male Restroom",
      "cubicles": ["SN-M1:C1", "SN-M2:C8"], "urinals": ["SN-M1:U1"] }
  ],
  "displays": [
    { "code": "DD.06", "token": "…", "titleId": "INFORMASI\nKETERSEDIAAN TOILET",
      "terminalId": "Terminal Domestik", "floorId": "Lantai 2",
      "slots": { "MAIN_A": "MALE", "MAIN_B": "ACCESSIBLE", "FAC_1": "FAMILY", "FAC_2": "NURSERY" },
      "nearest": { "LEFT": { "walkMinutes": 5, "female": "FEMALE-W", "male": "MALE", "accessible": "ACCESSIBLE" } } }
  ]
}
```

Alamat stall = `"deviceId:label"` — label sama dengan `id` di payload sensor.

## Struktur

```
aggregator/index.ts      in-memory aggregator (tanpa DB) — PM2 asdp-aggregator
src/domain/              schema DisplaySnapshot, telemetry, site-config, snapshot-builder (pure)
src/components/display/  KioskStage (atmosfer + scaling), DisplayView* (3 komposisi), icons (inline SVG)
src/hooks/               useDisplaySnapshot — MQTT retained + localStorage cache
src/infra/mqtt/topics.ts topik & parser
scripts/                 simulator, smoke-mqtt, check-config
config/                  site.example.json (template)
deploy/emqx/             emqx.conf, acl.conf (EMQX 5), auth-bootstrap.csv (gitignored)
docs/                    IOT-INTEGRATION.md, N8N-INTEGRATION.md, DEPLOYMENT.md, reference/*.png
```
