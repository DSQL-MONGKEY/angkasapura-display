import "dotenv/config";
import mqtt from "mqtt";
import type { Prisma } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";
import { buildDisplaySnapshot } from "../src/usecases/snapshot";
import {
  findDisplaysForZones,
  processTelemetry,
} from "../src/usecases/telemetry";
import {
  DeviceStatusSchema,
  TelemetryPayloadSchema,
} from "../src/domain/telemetry";
import {
  DEVICE_STATUS_FILTER,
  INGEST_STATUS_TOPIC,
  TELEMETRY_FILTER,
  displayTopic,
  parseDeviceTopic,
} from "../src/infra/mqtt/topics";

const SNAPSHOT_DEBOUNCE_MS = 250;
const SWEEP_INTERVAL_MS = 30_000;
const RETENTION_INTERVAL_MS = 6 * 60 * 60 * 1000;

function log(...args: unknown[]) {
  console.log(new Date().toISOString(), "[ingest]", ...args);
}

const url = process.env.MQTT_INGEST_URL;
if (!url) throw new Error("MQTT_INGEST_URL is not set");

const client = mqtt.connect(url, {
  username: process.env.MQTT_INGEST_USERNAME,
  password: process.env.MQTT_INGEST_PASSWORD,
  clientId: `asdp-ingest-${process.pid}-${Math.random().toString(16).slice(2, 8)}`,
  clean: true,
  reconnectPeriod: 3000,
  keepalive: 30,
  will: {
    topic: INGEST_STATUS_TOPIC,
    payload: Buffer.from("offline"),
    qos: 1,
    retain: true,
  },
});

const pendingPublish = new Map<string, ReturnType<typeof setTimeout>>();

/** Debounced per-display snapshot publishing so rapid bursts coalesce. */
function scheduleSnapshotPublish(code: string) {
  const existing = pendingPublish.get(code);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    pendingPublish.delete(code);
    void publishSnapshot(code);
  }, SNAPSHOT_DEBOUNCE_MS);
  pendingPublish.set(code, timer);
}

async function publishSnapshot(code: string) {
  try {
    const snapshot = await buildDisplaySnapshot(prisma, code);
    if (!snapshot) return;
    const topic = displayTopic(code);
    client.publish(topic, JSON.stringify(snapshot), { qos: 1, retain: true });
    log("published", topic);
  } catch (err) {
    log("publishSnapshot error", err instanceof Error ? err.message : err);
  }
}

async function publishAllSnapshots() {
  const displays = await prisma.display.findMany({ select: { code: true } });
  await Promise.all(displays.map((d) => publishSnapshot(d.code)));
}

async function cleanupRetention() {
  const days = Number(process.env.TELEMETRY_RETENTION_DAYS ?? 7);
  if (!Number.isFinite(days) || days <= 0) return;
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const result = await prisma.telemetryEvent.deleteMany({
    where: { receivedAt: { lt: cutoff } },
  });
  if (result.count > 0) {
    log(`retention: removed ${result.count} telemetry events older than ${days}d`);
  }
}

/** Re-publishes snapshots when a zone crosses the stale boundary. */
let lastStaleSet = new Set<string>();
async function stalenessSweep() {
  try {
    const staleMs = Number(process.env.ZONE_STALE_MS ?? 300_000);
    const zones = await prisma.zone.findMany({
      select: { id: true, lastTelemetryAt: true },
    });
    const now = Date.now();
    const stale = new Set(
      zones
        .filter(
          (z) => !z.lastTelemetryAt || now - z.lastTelemetryAt.getTime() > staleMs,
        )
        .map((z) => z.id),
    );
    const changed =
      [...stale].some((id) => !lastStaleSet.has(id)) ||
      [...lastStaleSet].some((id) => !stale.has(id));
    if (changed) {
      lastStaleSet = stale;
      log("staleness changed → republishing snapshots");
      await publishAllSnapshots();
    }
  } catch (err) {
    log("stalenessSweep error", err instanceof Error ? err.message : err);
  }
}

client.on("connect", () => {
  log(`connected to ${url}`);
  client.subscribe([TELEMETRY_FILTER, DEVICE_STATUS_FILTER], { qos: 1 });
  client.publish(INGEST_STATUS_TOPIC, "online", { qos: 1, retain: true });
  void publishAllSnapshots().catch((err) =>
    log("bootstrap publish error", err instanceof Error ? err.message : err),
  );
});

client.on("reconnect", () => log("reconnecting…"));
client.on("close", () => log("connection closed"));
client.on("error", (err) => log("error", err.message));

client.on("message", async (topic, payloadBuf) => {
  const parsedTopic = parseDeviceTopic(topic);
  if (!parsedTopic) return;
  const raw = payloadBuf.toString();

  try {
    if (parsedTopic.leaf === "status") {
      const status = DeviceStatusSchema.parse(raw);
      await prisma.sensorDevice
        .update({
          where: { id: parsedTopic.deviceId },
          data: { online: status === "online" },
        })
        .catch(() => undefined); // unknown device — ignore
      if (status === "offline") {
        const stalls = await prisma.stall.findMany({
          where: { sensorDeviceId: parsedTopic.deviceId },
          select: { zoneId: true },
          distinct: ["zoneId"],
        });
        const codes = await findDisplaysForZones(
          prisma,
          stalls.map((s) => s.zoneId),
        );
        codes.forEach(scheduleSnapshotPublish);
      }
      return;
    }

    const json: unknown = JSON.parse(raw);
    const parsed = TelemetryPayloadSchema.parse(json);

    await prisma.telemetryEvent.create({
      data: {
        deviceId: parsed.deviceId,
        topic,
        payload: json as Prisma.InputJsonValue,
      },
    });

    const result = await processTelemetry(prisma, parsed, new Date());
    if (result.unmatched.length > 0) {
      log(
        `unmatched readings from ${parsed.deviceId}: ${result.unmatched.join(", ")}`,
      );
    }
    if (result.unknownDevice) {
      log(`unknown device: ${parsed.deviceId}`);
    }

    const codes = await findDisplaysForZones(prisma, result.affectedZoneIds);
    codes.forEach(scheduleSnapshotPublish);
  } catch (err) {
    log(
      `message error (${topic})`,
      err instanceof Error ? err.message : err,
    );
  }
});

const sweepTimer = setInterval(stalenessSweep, SWEEP_INTERVAL_MS);
const retentionTimer = setInterval(cleanupRetention, RETENTION_INTERVAL_MS);

async function shutdown(signal: string) {
  log(`received ${signal}, shutting down…`);
  clearInterval(sweepTimer);
  clearInterval(retentionTimer);
  try {
    client.publish(INGEST_STATUS_TOPIC, "offline", { qos: 1, retain: true });
  } catch {
    // ignore
  }
  client.end(false, {}, () => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

log(`ingest worker starting (broker: ${url})`);
