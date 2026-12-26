# Integrasi n8n + MQTT — Officer Status Flag (Telegram → Toilet-Board)

Dokumen ini menjelaskan **konfigurasi manual** integrasi n8n dengan broker MQTT EMQX
untuk mengubah status operasional toilet dari chat petugas (Telegram bot), yang
langsung tampil sebagai **badge overlay** di layar `toilet-board` (TV Android).

Semua rahasia (password MQTT, token bot Telegram, token kiosk) **tidak ditulis di
dokumen ini** — lihat lokasi penyimpanannya masing-masing.

---

## 1. Ringkasan alur

```
Petugas → Telegram bot (mis. @babylawd_bot)
             │  pesan: "CLEANING PRIA" / "MAINTENANCE WANITA" / "NORMAL PRIA" …
             ▼
   Telegram Trigger (n8n, webhook publik via Cloudflare Tunnel)
             ▼
   Parse Flag (Code) ── alias zona ID + validasi + susun payload
             ▼
   Valid Command? (IF) ── false ──▶ Reply Help (format bantuan)
             │ true
             ▼
   Publish Toilet Status (MQTT node, RETAINED, QoS 1)
             │  topic: angkasapura/v1/toilet-status/{airport}/{zoneId}
             ▼
   EMQX ──retained──▶ asdp-aggregator (subscribe) ──▶ snapshot display/{code}
             ▼
   toilet-board TV: overlay badge + pesan di kartu zona (tanpa ubah layout)
             ▼
   Reply Confirmation (Telegram: balasan ke petugas)
```

- **n8n berjalan di VM yang sama** dengan EMQX (`/opt/asdp-infra`, docker compose),
  sehingga node MQTT memakai host internal docker **`emqx`** port `1883` — tidak ada
  broker yang diekspos ke internet.
- n8n UI publik: `https://palm-beach.alatcerdas.tech` (Cloudflare Tunnel → `:5678`).
- **Tidak ada database** — semua state (termasuk notice) adalah **retained MQTT**.

---

## 2. Komponen & lokasi

| Komponen | Lokasi | Catatan |
|---|---|---|
| EMQX | `/opt/asdp-infra` → container `asdp-infra-emqx-1` | 1883/8083 LAN, 18083 localhost |
| n8n | `/opt/asdp-infra` → container `asdp-infra-n8n-1` | 5678, publik via tunnel; data `./n8n-data` |
| Kredensial n8n | tersimpan terenkripsi di `/opt/asdp-infra/n8n-data` | jangan di-commit |
| App `toilet-board` | `/opt/angkasapura-display` (PM2 `asdp-app`, port 3001) | Next.js |
| Aggregator | `/opt/angkasapura-display` (PM2 `asdp-aggregator`) | in-memory, subscribe status |
| Config situs | `/etc/angkasapura-display/site.json` | zona, display, token kiosk |
| ACL & user EMQX | `/opt/asdp-infra/deploy/emqx/{acl.conf,auth-bootstrap.csv}` (juga repo `deploy/emqx/`) | user `n8n` |

---

## 3. Topik & payload MQTT

Root: `angkasapura/v1`. `{airport}` = `site.code` di `site.json` (contoh `SHIA`).
`{zoneId}` = `id` zona di `site.json` (contoh `MALE`, `FEMALE`, `ACCESSIBLE`, `FAMILY`, `NURSERY`, `FEMALE-W`).

| Topik | Arah | Retain | QoS | Publisher | Subscriber |
|---|---|---|---|---|---|
| `angkasapura/v1/toilet/{airport}/{deviceId}/telemetry` | device → broker | **ya** | 1 | sensor (`iot`) | aggregator (`svc-ingest`) |
| `angkasapura/v1/toilet/{airport}/{deviceId}/status` | device → broker | ya | 1 | sensor (`iot`, birth/LWT `online`/`offline`) | aggregator |
| **`angkasapura/v1/toilet-status/{airport}/{zoneId}`** | **broker → TV (via aggregator)** | **ya** | **1** | **n8n (user `n8n`)** | aggregator |
| `angkasapura/v1/display/{code}` | aggregator → TV | ya | 1 | aggregator | TV (`tv`) |
| `angkasapura/v1/aggregator/status` | aggregator | ya | 1 | aggregator | ops/dashboard |

### 3.1 Payload `toilet-status` (dari n8n)

```jsonc
// topic: angkasapura/v1/toilet-status/SHIA/MALE   (retain = true, qos = 1)
{
  "zoneId": "MALE",
  "status": "CLEANING",                 // CLEANING | MAINTENANCE | RENOVATION | NORMAL
  "message": "Sorry for the inconvenience.",   // opsional; default dipetakan app
  "updatedAt": 1766700000000,           // epoch ms (opsional)
  "source": "telegram",                 // opsional
  "by": "username_petugas"              // opsional (dari Telegram)
}
```

`status: "NORMAL"` → notice dihapus (retained `NORMAL` menimpa nilai sebelumnya).
`message` boleh tidak dikirim — app memakai pesan default berikut:

| status | label badge di TV | pesan default |
|---|---|---|
| `CLEANING` | `CLEANING` | Sorry for the inconvenience. |
| `MAINTENANCE` | `OUT OF ORDER` | Out of Order. Sorry for the inconvenience. Please use the nearest restroom |
| `RENOVATION` | `RENOVATION` | Restroom Closed for Renovation. We apologize for the inconvenience. |
| `NORMAL` | *(badge hilang)* | — |

Warna overlay: CLEANING teal · MAINTENANCE amber · RENOVATION merah. Badge adalah
`position:absolute` di atas kartu zona (z-index) — **tinggi kartu & layout tidak berubah**.
Zona yang terdampak: kartu utama (`MAIN_x`) dan kartu fasilitas (`FAC_x`) yang memuat zoneId tsb.

### 3.2 Alias zona yang diterima bot (format `FLAG ZONA`)

| Input chat | zoneId |
|---|---|
| `PRIA` | `MALE` |
| `WANITA` | `FEMALE` |
| `WANITA BARAT` | `FEMALE-W` |
| `DIFABEL` | `ACCESSIBLE` |
| `KELUARGA` | `FAMILY` |
| `LAKTASI` | `NURSERY` |

Kode zona langsung (`MALE`, `FEMALE`, …) juga diterima. Flag & nama zona
case-insensitive (`cleaning pria` valid).

---

## 4. Konfigurasi EMQX (user & ACL untuk n8n)

User `n8n` adalah **publish-only** ke `angkasapura/v1/toilet-status/#`.

**a) `deploy/emqx/auth-bootstrap.csv`** (tambahkan baris — bootstrap berlaku untuk user baru):

```csv
user_id,password,is_superuser
svc-ingest,<INGEST_PASSWORD>,true
iot,<IOT_PASSWORD>,false
tv,<TV_PASSWORD>,false
n8n,<N8N_MQTT_PASSWORD>,false
```

**b) `deploy/emqx/acl.conf`** (EMQX 5 — tuple `{username, ...}`):

```erlang
{allow, {username, "svc-ingest"}, all, ["angkasapura/v1/#"]}.
{allow, {username, "n8n"}, publish, ["angkasapura/v1/toilet-status/#"]}.
{allow, {username, "iot"}, publish, [
    "angkasapura/v1/toilet/+/+/telemetry",
    "angkasapura/v1/toilet/+/+/status"
]}.
{allow, {username, "tv"}, subscribe, ["angkasapura/v1/display/#"]}.
{deny, all}.
```

**c) Terapkan:**

```bash
cd /opt/asdp-infra
docker compose restart emqx
docker logs -f asdp-infra-emqx-1 | grep -iE "bootstrap|n8n|error"
```

> Catatan: bootstrap hanya meng-import **user baru**; user yang sudah ada di volume
> `emqx-data` tidak diubah. Rotasi password user lama lewat Dashboard/API atau
> `emqx ctl`.

---

## 5. Kredensial n8n yang dibutuhkan

Dua kredensial dibuat di n8n (UI: *Credentials → Add*, atau import CLI di §5.3):

### 5.1 `ASDP Telegram Bot` — tipe **Telegram API** (`telegramApi`)

| Field | Nilai |
|---|---|
| Access Token | token bot dari **@BotFather** (`<TELEGRAM_BOT_TOKEN>`) |
| Base URL | *(kosong — default api.telegram.org)* |

Membuat bot: chat @BotFather → `/newbot` → nama & username → salin token.

### 5.2 `ASDP EMQX MQTT` — tipe **MQTT** (`mqtt`)

| Field | Nilai |
|---|---|
| Protocol | `mqtt` |
| Host | `emqx` (DNS internal docker `asdp-infra_default`) |
| Port | `1883` |
| Username | `n8n` |
| Password | `<N8N_MQTT_PASSWORD>` (sama dengan bootstrap CSV) |
| Clean Session | `true` |

### 5.3 Import kredensial via CLI container (opsional, tanpa UI)

```jsonc
// /tmp/creds.json — HAPUS setelah import, jangan commit!
[
  { "id": "asdpTelegram01", "name": "ASDP Telegram Bot", "type": "telegramApi",
    "data": { "accessToken": "<TELEGRAM_BOT_TOKEN>" } },
  { "id": "asdpMqtt01", "name": "ASDP EMQX MQTT", "type": "mqtt",
    "data": { "protocol": "mqtt", "host": "emqx", "port": 1883,
              "username": "n8n", "password": "<N8N_MQTT_PASSWORD>", "clean": true } }
]
```

```bash
docker cp /tmp/creds.json asdp-infra-n8n-1:/tmp/creds.json
docker exec asdp-infra-n8n-1 n8n import:credentials --input=/tmp/creds.json
docker exec asdp-infra-n8n-1 rm -f /tmp/creds.json
rm -f /tmp/creds.json
```

---

## 6. Workflow n8n — "Toilet Board — Telegram Status Flag"

Workflow ID (instance saat ini): `jhrL2S7vW8jFsYqB`.
Status: **Published** (Telegram Trigger aktif; webhook terdaftar otomatis ke Telegram).

### 6.1 Daftar node & konfigurasi

| # | Node | Tipe & versi | Parameter kunci | Kredensial |
|---|---|---|---|---|
| 1 | **Telegram Trigger** | `n8n-nodes-base.telegramTrigger` v1.5 | Updates: `message` · *(opsional)* Additional Fields → Chat IDs / User IDs untuk allowlist | `telegramApi` → ASDP Telegram Bot |
| 2 | **Parse Flag** | `n8n-nodes-base.code` v2, mode `runOnceForAllItems` | `jsCode` lihat §6.2 | — |
| 3 | **Valid Command?** | `n8n-nodes-base.if` v2.2 | Kondisi boolean: `{{ $json.valid }}` is `true` (typeValidation strict) | — |
| 4 | **Publish Toilet Status** | `n8n-nodes-base.mqtt` v1 | Topic: `{{ $json.topic }}` · `sendInputData: false` · Message: `{{ $json.payload }}` · Options: QoS `1`, **Retain `true`** | `mqtt` → ASDP EMQX MQTT |
| 5 | **Reply Confirmation** | `n8n-nodes-base.telegram` v1.3 | `resource: message`, `operation: sendMessage` · Chat ID: `{{ $('Parse Flag').item.json.chatId }}` · Text: `{{ $('Parse Flag').item.json.reply }}` · Additional Fields → `appendAttribution: false` | `telegramApi` → ASDP Telegram Bot |
| 6 | **Reply Help** | `n8n-nodes-base.telegram` v1.3 | sama seperti #5, di branch **false** dari IF | `telegramApi` → ASDP Telegram Bot |

### 6.2 Wiring & kode Code node

```
Telegram Trigger ─▶ Parse Flag ─▶ Valid Command? ─┬─ true  ─▶ Publish Toilet Status ─▶ Reply Confirmation
                                                  └─ false ─▶ Reply Help
```

`jsCode` (Parse Flag — JavaScript):

```js
const input = $input.first().json;
const msg = input.message || input;
const chatId = (msg.chat && msg.chat.id) ? String(msg.chat.id) : '';
const raw = String(msg.text || '').trim().toUpperCase();
const parts = raw.split(' ').filter(Boolean);
const flag = parts[0] || '';
const zoneRaw = parts.slice(1).join(' ');

const aliases = {
  'PRIA': 'MALE', 'WANITA': 'FEMALE', 'DIFABEL': 'ACCESSIBLE',
  'KELUARGA': 'FAMILY', 'LAKTASI': 'NURSERY', 'WANITA BARAT': 'FEMALE-W',
  'MALE': 'MALE', 'FEMALE': 'FEMALE', 'ACCESSIBLE': 'ACCESSIBLE',
  'FAMILY': 'FAMILY', 'NURSERY': 'NURSERY', 'FEMALE-W': 'FEMALE-W'
};
const labels = {
  MALE: 'Toilet Pria', FEMALE: 'Toilet Wanita', 'FEMALE-W': 'Toilet Wanita Barat',
  ACCESSIBLE: 'Toilet Difabel', FAMILY: 'Toilet Keluarga', NURSERY: 'Ruang Laktasi'
};
const notices = {
  CLEANING: 'Sorry for the inconvenience.',
  MAINTENANCE: 'Out of Order. Sorry for the inconvenience. Please use the nearest restroom',
  RENOVATION: 'Restroom Closed for Renovation. We apologize for the inconvenience.'
};
const flags = ['CLEANING', 'MAINTENANCE', 'RENOVATION', 'NORMAL'];

const zoneId = aliases[zoneRaw] || '';
const valid = flags.indexOf(flag) >= 0 && !!zoneId;
const zoneLabel = labels[zoneId] || zoneId;
const from = (msg.from && (msg.from.username || msg.from.first_name)) || '';

let payload = {};
let reply;
if (valid) {
  if (flag === 'NORMAL') {
    payload = { zoneId, status: flag, updatedAt: Date.now(), source: 'telegram', by: from };
    reply = 'OK - status ' + zoneLabel + ' dikembalikan NORMAL (badge dihapus).';
  } else {
    payload = { zoneId, status: flag, message: notices[flag], updatedAt: Date.now(), source: 'telegram', by: from };
    reply = 'OK - ' + zoneLabel + ' ditandai ' + flag + '. Badge tampil di toilet-board: "' + notices[flag] + '"';
  }
} else {
  reply = 'Format tidak dikenali. Kirim: CLEANING|MAINTENANCE|RENOVATION|NORMAL <ZONA>. Zona: PRIA, WANITA, DIFABEL, KELUARGA, LAKTASI, WANITA BARAT. Contoh: CLEANING PRIA';
}
return [{ json: {
  valid, chatId, flag, zoneId, zoneLabel,
  topic: 'angkasapura/v1/toilet-status/SHIA/' + (zoneId || 'UNKNOWN'),
  payload: JSON.stringify(payload),
  reply
} }];
```

> `SHIA` di topic adalah `site.code` — samakan dengan `site.json` bila site berbeda.

### 6.3 Setelah workflow dibuat

1. **Publish/Activate** workflow (menu Publish / toggle Active) — ini yang mendaftarkan
   webhook ke Telegram. Verifikasi:
   ```bash
   curl -s "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
   # "url": "https://palm-beach.alatcerdas.tech/webhook/<id>/webhook", last_error_message: null
   ```
2. Kirim pesan ke bot: `CLEANING PRIA` → bot membalas konfirmasi; TV menampilkan badge.
3. `NORMAL PRIA` → badge hilang.

### 6.4 Membuat workflow manual via UI (ringkas)

- **Telegram Trigger**: credential ASDP Telegram Bot; Updates: `message`; *(opsional)*
  Additional Fields → Chat IDs: daftar `chat_id` petugas dipisah koma (allowlist).
- **Code**: tempel `jsCode` §6.2.
- **IF**: kondisi `{{ $json.valid }}` → boolean `true`.
- **MQTT**: credential ASDP EMQX MQTT; Topic `{{ $json.topic }}`; aktifkan
  **Send Input Data = OFF**, Message `{{ $json.payload }}`; Options → QoS `1`,
  **Retain `true`**.
- **Telegram (sendMessage)** ×2: Chat ID `{{ $('Parse Flag').item.json.chatId }}`;
  Text `{{ $('Parse Flag').item.json.reply }}`; Additional Fields → Append n8n
  Attribution = OFF.

---

## 7. Environment variables

### 7.1 App & aggregator (`/opt/angkasapura-display/.env` di VM; `.env.example` di repo)

| Variabel | Contoh | Wajib | Dipakai oleh | Keterangan |
|---|---|---|---|---|
| `MQTT_INGEST_URL` | `mqtt://localhost:1883` (VM) / `mqtt://localhost:1883` | ✅ | `asdp-aggregator` | broker EMQX TCP |
| `MQTT_INGEST_USERNAME` | `svc-ingest` | ✅ | aggregator | subscribe `toilet/#` + `toilet-status/+/+`, publish `display/#` |
| `MQTT_INGEST_PASSWORD` | `<INGEST_PASSWORD>` | ✅ | aggregator | dari auth-bootstrap CSV |
| `MQTT_TV_USERNAME` | `tv` | ✅ | `asdp-app` (dipropagasi ke browser TV) | subscribe `display/#` |
| `MQTT_TV_PASSWORD` | `<TV_PASSWORD>` | ✅ | `asdp-app` | cookie kredensial WS TV |
| `MQTT_IOT_USERNAME` | `iot` | dev | simulator / firmware | publish telemetry & status |
| `MQTT_IOT_PASSWORD` | `<IOT_PASSWORD>` | dev | simulator / smoke test | — |
| `MQTT_WS_PORT` | `8083` | — | referensi | port WebSocket EMQX (browser memakai `window.location.hostname:8083`) |
| `NEXT_PUBLIC_MQTT_WS_URL` | `ws://<host>:8083/mqtt` | opsional | browser TV | override URL WS (default diturunkan dari hostname) |
| `SITE_CONFIG_PATH` | `/etc/angkasapura-display/site.json` | opsional | app + aggregator + scripts | default prod `/etc/angkasapura-display/site.json`, dev `./config/site.json` |
| `ZONE_STALE_MS` | `300000` | opsional | aggregator | umur data sebelum zona dianggap basi (amber) |

> **Tidak ada** `DATABASE_URL` / `INGEST_HTTP_TOKEN` lagi (database sudah dihapus).

### 7.2 n8n (`/opt/asdp-infra/docker-compose.yml`, service `n8n`)

| Variabel | Nilai saat ini | Keterangan |
|---|---|---|
| `GENERIC_TIMEZONE` / `TZ` | `Asia/Jakarta` | timezone workflow |
| `N8N_HOST` | `palm-beach.alatcerdas.tech` | host publik UI/webhook |
| `N8N_PORT` | `5678` | port internal |
| `N8N_PROTOCOL` | `https` | skema URL publik (di belakang Cloudflare Tunnel) |
| `WEBHOOK_URL` | `https://palm-beach.alatcerdas.tech/` | base URL webhook Telegram |
| `N8N_PROXY_HOPS` | `1` | jumlah proxy (Cloudflare) |

### 7.3 Kredensial yang TIDAK di env (tersimpan di n8n credential store)

| Nama kredensial | Tipe | Isi |
|---|---|---|
| `ASDP Telegram Bot` | `telegramApi` | `accessToken` = token bot dari @BotFather |
| `ASDP EMQX MQTT` | `mqtt` | `protocol=mqtt`, `host=emqx`, `port=1883`, `username=n8n`, `password=<N8N_MQTT_PASSWORD>`, `clean=true` |

### 7.4 file EMQX

| File | Isi |
|---|---|
| `deploy/emqx/auth-bootstrap.csv` | baris user `svc-ingest`, `iot`, `tv`, `n8n` (password di sini, file asli tidak di-commit; contoh di `auth-bootstrap.csv.example`) |
| `deploy/emqx/acl.conf` | aturan izin per username (lihat §4) |
| `deploy/emqx/emqx.conf` | listener 1883/8083, authn built-in DB, authz file |

### 7.5 Config situs (`/etc/angkasapura-display/site.json`, symlink `config/site.json`)

```jsonc
{
  "site": { "code": "SHIA", "airportTitle": "Soekarno-Hatta", "airportSubtitle": "International Airport", "tagline": "Serving Excellence" },
  "zones": [
    { "id": "MALE", "kind": "MALE", "nameId": "Toilet Pria", "nameEn": "Male Restroom",
      "cubicles": ["SN-M1:C1", "SN-M2:C8"], "urinals": ["SN-M1:U1"] }
  ],
  "displays": [
    { "code": "DD.08", "token": "<KIOSK_TOKEN>",
      "titleId": "INFORMASI\nKETERSEDIAAN TOILET", "titleEn": "Restroom Availability Information",
      "terminalId": "Terminal Domestik", "terminalEn": "Domestic Terminal",
      "floorId": "Lantai 2", "floorEn": "2nd Floor",
      "slots": { "MAIN_A": "MALE", "MAIN_B": "FEMALE", "FAC_1": "ACCESSIBLE", "FAC_2": "FAMILY", "FAC_3": "NURSERY" },
      "nearest": { "LEFT": { "walkMinutes": 5, "female": "FEMALE-W", "male": "MALE", "accessible": "ACCESSIBLE" } } }
  ]
}
```

`zone.id` harus sama dengan segmen `{zoneId}` di topic `toilet-status` dan nilai
`aliases` di node Parse Flag. Validasi: `bun run config:check`.

---

## 8. Verifikasi & uji

### 8.1 Uji cepat dari Telegram

| Kirim ke bot | Balasan bot | TV (DD.08) |
|---|---|---|
| `CLEANING PRIA` | OK — Toilet Pria ditandai CLEANING … | badge teal CLEANING + pesan di kartu Pria |
| `MAINTENANCE WANITA` | OK — Toilet Wanita ditandai MAINTENANCE … | badge amber OUT OF ORDER di kartu Wanita |
| `RENOVATION LAKTASI` | OK — Ruang Laktasi ditandai RENOVATION … | badge merah RENOVATION di kartu Laktasi |
| `NORMAL PRIA` | OK — status … dikembalikan NORMAL | badge hilang |
| `halo` (invalid) | pesan bantuan format | — |

### 8.2 Cek log & topic

```bash
ssh linuxuser@100.107.164.29
pm2 logs asdp-aggregator --lines 20 --nostream   # "notice MALE → CLEANING", "published …/display/DD.08"
pm2 logs asdp-app --lines 10 --nostream
docker logs asdp-infra-n8n-1 2>&1 | tail -20     # eksekusi workflow
```

- n8n UI → **Executions**: lihat eksekusi sukses/gagal per pesan.
- MQTTX (dari Mac via Tailscale `100.107.164.29:1883` atau LAN `.124:1883`):
  subscribe `angkasapura/v1/toilet-status/#` → pesan retained tampil;
  subscribe `angkasapura/v1/display/#` → snapshot memuat field `notice`.
- Atau via CLI di VM (`n8n` user, publish-only):
  ```bash
  bun -e 'import mqtt from "mqtt"; const c=mqtt.connect("mqtt://localhost:1883",{username:"n8n",password:"<N8N_MQTT_PASSWORD>"}); c.on("connect",()=>{ c.publish("angkasapura/v1/toilet-status/SHIA/MALE", JSON.stringify({zoneId:"MALE",status:"NORMAL"}), {qos:1,retain:true}); setTimeout(()=>process.exit(0),400); });'
  ```

### 8.3 Cek webhook Telegram

```bash
curl -s "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
# url harus https://palm-beach.alatcerdas.tech/webhook/<id>/webhook dan last_error_message null
```

---

## 9. Operasional & troubleshooting

| Gejala | Penyebab umum | Perbaikan |
|---|---|---|
| Bot tidak membalas sama sekali | workflow belum Published; webhook salah | Publish workflow; cek `getWebhookInfo`; cek log n8n container |
| Bot membalas "Format tidak dikenali" | nama zona salah ketik | gunakan daftar zona §3.2 |
| Bot balas OK tapi TV tidak berubah | node MQTT gagal (kredensial/ACL) atau aggregator mati | cek Executions n8n; `docker logs asdp-emqx-1`; `pm2 status asdp-aggregator`; `pm2 logs asdp-aggregator` |
| Badge muncul di zona salah | alias/zona di node Parse Flag vs `site.json` | cocokkan `zoneId` |
| Perubahan pesan/flag | edit `jsCode` node Parse Flag (n8n UI) → Publish ulang | TV memakai `message` dari payload (fallback default di app) |
| Ganti password MQTT n8n | ubah di `auth-bootstrap.csv` tidak berlaku utk user lama | ubah via EMQX Dashboard/API atau buat user baru + update credential n8n |
| Allowlist petugas | Telegram Trigger → Additional Fields → Chat IDs (`chat_id` dipisah koma) | ambil `chat_id` dari log eksekusi pertama |
| Restart aman | semua state retained | `pm2 restart asdp-aggregator` → recover; `docker compose restart emqx` → TV amber lalu pulih |

---

## 10. Referensi file terkait

| File | Isi |
|---|---|
| `src/domain/snapshot.ts` | schema `ZoneNotice`, `NOTICE_LABELS`, `NOTICE_MESSAGES`, `ToiletNoticePayloadSchema` |
| `src/domain/snapshot-builder.ts` | derivasi notice ke snapshot display |
| `aggregator/index.ts` | subscribe `toilet-status/+/+`, `handleNotice`, republish display |
| `src/components/display/DisplayView.tsx` | `NoticeOverlay` (badge + pesan di kartu) |
| `src/app/globals.css` | style `.zone-notice-*` + skala landscape/compact |
| `deploy/emqx/acl.conf`, `auth-bootstrap.csv.example` | aturan user `n8n` |
| `docs/IOT-INTEGRATION.md` | kontrak topik lengkap (telemetry, status device, notice) |
| `docs/DEPLOYMENT.md` | deploy VM (PM2 + EMQX docker, tanpa DB) |
