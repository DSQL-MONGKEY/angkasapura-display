/**
 * asdp-aggregator — in-memory MQTT aggregator (NO database).
 *
 * - subscribes retained device telemetry + status from EMQX
 * - keeps the latest device states in memory (recovered from retained
 *   messages after any restart — EMQX is the store)
 * - derives per-display snapshots and publishes them RETAINED to
 *   angkasapura/v1/display/{code} for the thin kiosk clients
 *
 * Run: bun aggregator/index.ts   (PM2: asdp-aggregator)
 */
import mqtt from "mqtt";
import { loadSiteConfig } from "../src/lib/site-config";
import type { DeviceStates } from "../src/domain/snapshot-builder";
import {
  buildDisplaySnapshot,
  displaysByZones,
  zonesByDevice,
} from "../src/domain/snapshot-builder";
import {
  DeviceStatusSchema,
  TelemetryPayloadSchema,
} from "../src/domain/telemetry";
import {
  NOTICE_MESSAGES,
  ToiletNoticePayloadSchema,
  type ZoneNotice,
} from "../src/domain/snapshot";
import {
  AGGREGATOR_STATUS_TOPIC,
  DEVICE_STATUS_FILTER,
  TELEMETRY_FILTER,
  TOILET_STATUS_FILTER,
  TOPIC_ROOT,
  displayTopic,
  parseDeviceTopic,
} from "../src/infra/mqtt/topics";

const SNAPSHOT_DEBOUNCE_MS = 250;
const SWEEP_INTERVAL_MS = 30_000;
const RECOVERY_SETTLE_MS = 1_500;

function log(...args: unknown[]) {
  console.log(new Date().toISOString(), "[aggregator]", ...args);
}

const url = process.env.MQTT_INGEST_URL;
if (!url) throw new Error("MQTT_INGEST_URL is not set");

const config = loadSiteConfig();
log(
  `config loaded: site=${config.site.code} zones=${config.zones.length} displays=${config.displays.length}`,
);

const staleMs = Number(process.env.ZONE_STALE_MS ?? 300_000);
const zoneByDevice = zonesByDevice(config);
const displayByZone = displaysByZones(config);

/** latest state per device (in-memory only; rebuilt from retained on connect) */
const states: DeviceStates = {};
/** active officer notices per zone (from retained toilet-status topics) */
const notices: Record<string, ZoneNotice> = {};
const zoneIds = new Set(config.zones.map((z) => z.id));

const client = mqtt.connect(url, {
  username: process.env.MQTT_INGEST_USERNAME,
  password: process.env.MQTT_INGEST_PASSWORD,
  clientId: `asdp-aggregator-${process.pid}-${Math.random().toString(16).slice(2, 8)}`,
  clean: true,
  reconnectPeriod: 3000,
  keepalive: 30,
  will: {
    topic: AGGREGATOR_STATUS_TOPIC,
    payload: Buffer.from("offline"),
    qos: 1,
    retain: true,
  },
});

/* ---------- publishing (debounced per display) ---------- */

const pending = new Map<string, ReturnType<typeof setTimeout>>();
const lastPublished = new Map<string, string>();
let connected = false;

function scheduleDisplay(code: string) {
  const existing = pending.get(code);
  if (existing) clearTimeout(existing);
  pending.set(
    code,
    setTimeout(() => {
      pending.delete(code);
      publishDisplay(code);
    }, SNAPSHOT_DEBOUNCE_MS),
  );
}

function publishDisplay(code: string, force = false) {
  if (!connected) return;
  try {
    const snapshot = buildDisplaySnapshot(config, code, states, {
      now: Date.now(),
      staleMs,
      notices,
    });
    if (!snapshot) return;
    // change detection without generatedAt (keeps sweep quiet)
    const fingerprint = JSON.stringify({ ...snapshot, generatedAt: "" });
    if (!force && lastPublished.get(code) === fingerprint) return;
    lastPublished.set(code, fingerprint);
    client.publish(displayTopic(code), JSON.stringify(snapshot), {
      qos: 1,
      retain: true,
    });
    log("published", displayTopic(code));
  } catch (err) {
    log("publish error", err instanceof Error ? err.message : err);
  }
}

function publishAll(force = false) {
  for (const d of config.displays) publishDisplay(d.code, force);
}

function scheduleForDevice(deviceId: string) {
  const zoneIds = zoneByDevice.get(deviceId);
  if (!zoneIds) return;
  for (const zoneId of zoneIds) {
    const codes = displayByZone.get(zoneId);
    if (!codes) continue;
    for (const code of codes) scheduleDisplay(code);
  }
}

/* ---------- inbound messages ---------- */

/**
 * Officer notice topic: angkasapura/v1/toilet-status/{airport}/{zoneId}
 * payload: { status: CLEANING|MAINTENANCE|RENOVATION|NORMAL, message?, ... }
 * NORMAL removes the notice.
 */
function handleNotice(topic: string, raw: string) {
  const parts = topic.split("/");
  if (parts.length !== 5 || parts[0] !== "angkasapura" || parts[1] !== "v1") return;
  const [, , , airport, zoneId] = parts;
  if (airport !== config.site.code || !zoneIds.has(zoneId)) {
    log(`status topic ignored (unknown airport/zone): ${topic}`);
    return;
  }
  const parsed = ToiletNoticePayloadSchema.parse(JSON.parse(raw));
  if (parsed.status === "NORMAL") {
    delete notices[zoneId];
  } else {
    notices[zoneId] = {
      status: parsed.status,
      message: parsed.message?.trim() || NOTICE_MESSAGES[parsed.status],
      updatedAt: new Date(parsed.updatedAt ?? Date.now()).toISOString(),
    };
  }
  log(`notice ${zoneId} → ${parsed.status}`);
  const codes = displayByZone.get(zoneId);
  if (codes) for (const code of codes) scheduleDisplay(code);
}

function handleMessage(topic: string, payload: Buffer) {
  if (topic.startsWith(`${TOPIC_ROOT}/toilet-status/`)) {
    try {
      handleNotice(topic, payload.toString());
    } catch (err) {
      log("notice error", err instanceof Error ? err.message : err);
    }
    return;
  }
  const parsedTopic = parseDeviceTopic(topic);
  if (!parsedTopic) return;
  const raw = payload.toString();

  try {
    if (parsedTopic.leaf === "status") {
      const status = DeviceStatusSchema.parse(raw);
      if (!zoneByDevice.has(parsedTopic.deviceId)) return; // unknown device
      const st = states[parsedTopic.deviceId] ?? { occupied: {}, ts: 0 };
      st.online = status === "online";
      states[parsedTopic.deviceId] = st;
      scheduleForDevice(parsedTopic.deviceId);
      return;
    }

    const payloadJson: unknown = JSON.parse(raw);
    const parsed = TelemetryPayloadSchema.parse(payloadJson);
    if (!zoneByDevice.has(parsed.deviceId)) {
      log("unknown device:", parsed.deviceId);
      return;
    }
    const st = states[parsed.deviceId] ?? { occupied: {}, ts: 0 };
    for (const r of parsed.stalls) st.occupied[r.id] = r.occupied;
    for (const r of parsed.urinals) st.occupied[r.id] = r.occupied;
    st.ts = parsed.ts;
    states[parsed.deviceId] = st;
    scheduleForDevice(parsed.deviceId);
  } catch (err) {
    log(
      `message error (${topic})`,
      err instanceof Error ? err.message : err,
    );
  }
}

client.on("connect", () => {
  connected = true;
  log(`connected to ${url}`);
  lastPublished.clear();
  client.publish(AGGREGATOR_STATUS_TOPIC, "online", { qos: 1, retain: true });
  client.subscribe(
    [TELEMETRY_FILTER, DEVICE_STATUS_FILTER, TOILET_STATUS_FILTER],
    { qos: 1 },
  );
  // retained device messages replay immediately; publish once settled
  setTimeout(() => {
    if (!connected) return;
    publishAll(true);
  }, RECOVERY_SETTLE_MS);
});

client.on("close", () => {
  connected = false;
});
client.on("reconnect", () => log("reconnecting…"));
client.on("error", (err) => log("error", err.message));
client.on("message", handleMessage);

/* ---------- staleness sweep: republish when freshness changed ---------- */

const sweepTimer = setInterval(() => {
  if (connected) publishAll(false);
}, SWEEP_INTERVAL_MS);

async function shutdown(signal: string) {
  log(`received ${signal}, shutting down…`);
  clearInterval(sweepTimer);
  for (const t of pending.values()) clearTimeout(t);
  try {
    client.publish(AGGREGATOR_STATUS_TOPIC, "offline", { qos: 1, retain: true });
  } catch {
    // ignore
  }
  client.end(false, {}, () => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

log(`aggregator starting (broker: ${url})`);
