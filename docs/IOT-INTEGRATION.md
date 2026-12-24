# IoT Integration — Kontrak MQTT

> Dokumen untuk tim firmware/perangkat IoT. Aplikasi display **hanya menampilkan**
> telemetry yang dipublikasikan sensor ke broker EMQX; mapping perangkat→stall
> dilakukan di database oleh operator.

## 1. Broker

| Item | Nilai |
|---|---|
| Broker | EMQX 5.x (docker-compose, service `emqx`) |
| TCP (perangkat) | `mqtt://<mini-pc>:1883` |
| WebSocket (TV/kiosk) | `ws://<mini-pc>:8083/mqtt` |
| Dashboard (host only) | `http://<mini-pc>:18083` |
| Auth | username/password (built-in database, di-bootstrap dari `deploy/emqx/auth-bootstrap.csv`) |
| QoS | 1 |

User yang tersedia:

| User | Dipakai oleh | Hak |
|---|---|---|
| `iot` | sensor node | **publish saja** ke topik telemetry & status miliknya |
| `tv` | browser kiosk | **subscribe saja** `angkasapura/v1/display/#` |
| `svc-ingest` | ingest worker | subscribe semua telemetry, publish snapshot display |

Authorization bersumber dari `deploy/emqx/acl.conf` (deny-all default).

## 2. Topik

```
angkasapura/v1/toilet/{airport}/{deviceId}/telemetry   ← sensor → broker (QoS1)
angkasapura/v1/toilet/{airport}/{deviceId}/status      ← sensor → broker (retained, birth + LWT)
angkasapura/v1/display/{displayCode}                   ← ingest worker → broker (retained)
angkasapura/v1/ingest/status                           ← worker (retained, health)
```

- `{airport}` = kode bandara di database (seed: `SHIA`).
- `{deviceId}` = ID perangkat unik (contoh `SN-M1`); harus sama dengan `SensorDevice.id` di database.
- `{displayCode}` = kode display (contoh `DD.06`).

## 3. Payload telemetry

Satu pesan berisi **snapshot lengkap seluruh bacaan sensor** (bukan delta).
Kirim dengan interval 2–10 detik atau saat ada perubahan.

```jsonc
// topic: angkasapura/v1/toilet/SHIA/SN-M1/telemetry
{
  "deviceId": "SN-M1",          // wajib, harus sama dengan topik
  "ts": 1766589600000,          // epoch ms (opsional)
  "fw": "1.2.0",                // versi firmware (opsional)
  "stalls": [                   // kubikel/seat toilet
    { "id": "C1", "occupied": false },
    { "id": "C2", "occupied": true }
  ],
  "urinals": [                  // urinal (opsional, hanya zona pria)
    { "id": "U1", "occupied": false }
  ],
  "battery": 3.87,              // volt (opsional)
  "rssi": -58                   // dBm (opsional)
}
```

Validasi: `zod` (`src/domain/telemetry.ts`). Field tidak dikenal diabaikan.
Bacaan dengan `id` yang tidak ter-mapping di database akan dicatat sebagai
`unmatched` di log worker dan diabaikan.

### Aturan mapping label

- `stalls[].id` ↔ kolom `Stall.label` milik perangkat tersebut
  (`Stall.sensorDeviceId = deviceId`).
- Label konvensional: `C1..Cn` = kubikel, `U1..Un` = urinal, tapi label apa pun
  yang konsisten antara firmware dan database diperbolehkan.
- `occupied: true` = terisi/pakai, `false` = tersedia.

## 4. Status perangkat (birth/LWT)

Sensor **wajib** menyetel Last Will & Testament saat CONNECT:

```jsonc
// topic: angkasapura/v1/toilet/SHIA/SN-M1/status
"online"    // birth message — publish retained saat connect
"offline"   // LWT — broker publish retained saat koneksi putih tak wajar
```

Worker menandai `SensorDevice.online` dari pesan ini. Ketika perangkat berhenti
mengirim telemetry lebih lama dari `ZONE_STALE_MS` (default 5 menit), zona yang
terdampak ditampilkan **amber** pada TV (status data basi).

## 5. Sequence

```
Sensor                         EMQX                    Worker                     TV (Fully Kiosk)
  │  CONNECT + LWT offline       │                        │                           │
  │  PUBLISH status "online"     │                        │                           │
  │  PUBLISH telemetry ─────────▶│ ──▶ (ingest worker subscribe toilet/#)             │
  │                              │        validate zod → update stalls    │          │
  │                              │        recompute zone availability     │          │
  │                              │        upsert TelemetryEvent           │          │
  │                              │        publish retained display/DD.06 ─┼─────────▶│ (ws :8083)
  │                              │                                        │          │ UI animasi tanpa reload
```

Fallback: bila WebSocket TV ke broker putus, TV otomatis polling
`GET /api/display/{code}?token=…` tiap 5 detik (React Query) dan kembali ke MQTT
saat koneksi pulih. Tidak pernah ada reload halaman.

## 6. Checklist onboarding perangkat baru

1. Operator membuat `SensorDevice` (id = deviceId firmware) dan stall-stall-nya
   (label + zona) di database — contoh via `prisma/seed.ts` atau SQL.
2. Firmware dikonfigurasi: broker `mqtt://<mini-pc>:1883`, user `iot`,
   `deviceId` sesuai database, LWT ke topik status.
3. Verifikasi: jalankan `bun scripts/smoke-mqtt.ts` (smoke test penuh) dan
   amati log worker (`docker compose logs -f worker`).

## 7. Simulasi tanpa perangkat

`bun run sim` mempublikasikan telemetry untuk seluruh layout seed (toggle
acak). Dipakai untuk demo/uji TV sebelum sensor asli terpasang; di produksi
jalankan via `docker compose --profile sim up simulator`.

## 8. Contoh firmware (pseudocode ESP32)

```cpp
const char* TOPIC = "angkasapura/v1/toilet/SHIA/SN-M1";
// CONNECT
mqtt.setWill(String(TOPIC) + "/status", 1, true, "offline");
mqtt.connect("SN-M1", "iot", IOT_PASSWORD);
mqtt.publish(String(TOPIC) + "/status", "online", true, 1);
// loop tiap 5s
mqtt.publish(String(TOPIC) + "/telemetry", buildSnapshotJson(), false, 1);
```
