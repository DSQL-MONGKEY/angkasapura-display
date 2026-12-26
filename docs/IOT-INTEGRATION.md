# IoT Integration — Kontrak MQTT (tanpa database)

> Dokumen untuk tim firmware/perangkat IoT. EMQX adalah satu-satunya penyimpan
> state: semua data yang dibutuhkan layar disimpan sebagai **retained message**
> di broker. Tidak ada database, tidak ada worker yang menulis ke DB.

## 1. Broker

| Item | Nilai |
|---|---|
| Broker | EMQX 5.x (container `docker compose up -d emqx` di mini-PC) |
| TCP (perangkat) | `mqtt://<mini-pc>:1883` |
| WebSocket (TV) | `ws://<mini-pc>:8083/mqtt` |
| Dashboard | `127.0.0.1:18083` (host-only — akses via SSH tunnel) |
| Auth | username/password (built-in database, bootstrap dari `deploy/emqx/auth-bootstrap.csv`) |
| QoS | 1 |

User:

| User | Dipakai oleh | Hak (ACL `deploy/emqx/acl.conf`) |
|---|---|---|
| `iot` | sensor node | **publish saja** ke `angkasapura/v1/toilet/+/+/telemetry` dan `.../status` |
| `tv` | browser kiosk | **subscribe saja** ke `angkasapura/v1/display/#` |
| `svc-ingest` | aggregator (server) | subscribe semua telemetri & publish `display/#` (superuser internal) |

## 2. Topik

```
angkasapura/v1/toilet/{airport}/{deviceId}/telemetry   sensor → broker  (QoS1, RETAINED)
angkasapura/v1/toilet/{airport}/{deviceId}/status      sensor → broker  (QoS1, RETAINED, birth+LWT)
angkasapura/v1/display/{displayCode}                   aggregator → broker (QoS1, RETAINED)
angkasapura/v1/aggregator/status                       aggregator (retained, online/offline)
```

- `{airport}` = kode site di `site.json` (contoh `SHIA`).
- `{deviceId}` = ID unik node sensor (harus terdaftar di `site.json`).
- `{displayCode}` = `DD.06`, `DD.07`, `DD.08` (dari `site.json`).

## 3. Payload telemetry (WAJIB retained)

```jsonc
// topic: angkasapura/v1/toilet/SHIA/SN-M1/telemetry   (retain = true!)
{
  "deviceId": "SN-M1",          // wajib = {deviceId} di topik
  "ts": 1766589600000,          // WAJIB — epoch ms saat pembacaan; menentukan status basi
  "fw": "1.2.0",                // opsional
  "stalls":  [ { "id": "C1", "occupied": false }, { "id": "C2", "occupied": true } ],
  "urinals": [ { "id": "U1", "occupied": false } ],  // opsional (zona pria)
  "battery": 3.87,              // opsional
  "rssi": -58                   // opsional
}
```

**Aturan penting:**

1. **`retain: true` wajib** — broker menyimpan pesan terakhir per device. TV
   dan aggregator yang baru connect/reconnect langsung menerimanya (ini juga
   mekanisme fallback saat koneksi putus).
2. **`ts` wajib** — dipakai untuk deteksi data basi: bila `now - ts >
   ZONE_STALE_MS` (default 5 menit) zona tampil amber. Karena retained lama
   akan diputar ulang ke subscriber baru, `ts` adalah satu-satunya penanda umur.
3. **Snapshot lengkap per pesan** (bukan delta); label harus sama dengan yang
   dipetakan di `site.json` (`"deviceId:label"`), misal `"SN-M1:C1"`.
4. Kirim tiap 2–10 detik atau saat ada perubahan.

## 4. Status perangkat (birth/LWT, retained)

```jsonc
// topic: angkasapura/v1/toilet/SHIA/SN-M1/status   (retain = true)
"online"    // publish retained saat connect
"offline"   // LWT — broker publish retained saat koneksi putus
```

Device dengan status `offline` → seluruh zona yang dilayaninya dianggap basi
(amber). Ini melengkapi cek `ts`.

## 5. Officer notice / status flag (retained)

Petugas (Telegram bot via n8n) mengubah status operasional zona:

```
angkasapura/v1/toilet-status/{airport}/{zoneId}     (QoS1, RETAINED, publish oleh user `n8n`)
```

```jsonc
{ "zoneId": "MALE", "status": "CLEANING",        // CLEANING | MAINTENANCE | RENOVATION | NORMAL
  "message": "Sorry for the inconvenience.",      // opsional — default per status tersedia di app
  "updatedAt": 1766700000000, "source": "telegram" }
```

| status | badge di layar | pesan default |
|---|---|---|
| `CLEANING` | CLEANING | *Sorry for the inconvenience.* |
| `MAINTENANCE` | OUT OF ORDER | *Out of Order. Sorry for the inconvenience. Please use the nearest restroom* |
| `RENOVATION` | RENOVATION | *Restroom Closed for Renovation. We apologize for the inconvenience.* |
| `NORMAL` | (badge dihapus) | — |

Aggregator subscribe `toilet-status/+/+` (retained) dan menyertakan `notice` pada zona
di snapshot display; badge tampil sebagai overlay di kartu zona tanpa mengubah layout.
Status bertahan sampai di-clear dengan `NORMAL` (retained).

Konfigurasi manual n8n (Telegram bot → topic ini), kredensial, workflow, dan
env variables: **[`docs/N8N-INTEGRATION.md`](N8N-INTEGRATION.md)**.

## 6. Alur data (di dalam mini-PC)

```
Sensor ──(retained telemetry/status)──▶ EMQX ◀──(retained)── aggregator (in-memory, PM2)
                                           ▲                 └─ publish retained display/{code}
                                           │
TV Fully Kiosk ◀──ws subscribe display/{code}──┘
  ├─ live: snapshot baru tiap perubahan
  ├─ WS putus: state terakhir tetap tampil (dot amber)
  ├─ reconnect: broker kirim retained → pulih otomatis
  └─ reload saat broker mati: snapshot terakhir dari cache localStorage
```

Aggregator tidak menyimpan disk apa pun; bila di-restart ia subscribe ulang dan
seluruh state device kembali dari retained EMQX.

## 7. Onboarding perangkat baru

1. Tambahkan alamat stall device ke zona di **`/etc/angkasapura-display/site.json`**
   (atau `config/site.json` saat dev), misal `"SN-M3:C1"`.
2. Validasi: `bun run config:check`.
3. Restart aggregator: `pm2 restart asdp-aggregator` (app tidak perlu restart).
4. Firmware: broker `mqtt://<mini-pc>:1883`, user `iot`, `deviceId` sesuai
   site.json, `retain=true` pada telemetry & status, LWT `offline`, `ts` wajib.
5. Verifikasi: `pm2 logs asdp-aggregator` (tidak ada "unknown device") dan
   dashboard EMQX (Monitoring → Clients).

## 8. Simulasi & uji tanpa perangkat

```bash
bun run sim              # simulator semua device dari site.json (publish retained)
bun scripts/smoke-mqtt.ts  # acceptance: authn, ACL, retained delivery, alur pipeline, recovery
```

## 9. Contoh firmware (pseudocode ESP32)

```cpp
const char* TOPIC = "angkasapura/v1/toilet/SHIA/SN-M3";
mqtt.setWill(String(TOPIC) + "/status", 1, true, "offline");     // LWT retained
mqtt.connect("SN-M3", "iot", IOT_PASSWORD);                       // clientId unik!
mqtt.publish(String(TOPIC) + "/status", "online", true, 1);      // birth retained
// loop tiap 5 detik:
mqtt.publish(String(TOPIC) + "/telemetry", buildSnapshotJson(), true, 1); // retain=true
```
