/**
 * Sensor node simulator — publishes the exact telemetry contract from
 * docs/IOT-INTEGRATION.md so the full pipeline can be validated before real
 * IoT devices exist. Mirrors the seeded device/stall layout.
 *
 * Run: bun run sim        (broker via SIM_BROKER_URL, default mqtt://localhost:1883)
 * In docker:              docker compose --profile sim up simulator
 */
import "dotenv/config";
import mqtt from "mqtt";
import {
  deviceStatusTopic,
  telemetryTopic,
} from "../src/infra/mqtt/topics";

const AIRPORT = process.env.SIM_AIRPORT ?? "SHIA";
const URL = process.env.SIM_BROKER_URL ?? "mqtt://localhost:1883";
const USERNAME = process.env.MQTT_IOT_USERNAME ?? "iot";
const PASSWORD = process.env.MQTT_IOT_PASSWORD ?? "iot_dev_pw";
const INTERVAL_MS = Number(process.env.SIM_INTERVAL_MS ?? 4000);

// deviceId → stall layout (mirrors prisma/seed.ts)
const DEVICES: Record<string, { stalls: string[]; urinals: string[] }> = {
  "SN-M1": { stalls: ["C1", "C2", "C3", "C4"], urinals: ["U1", "U2", "U3", "U4", "U5"] },
  "SN-M2": { stalls: ["C5", "C6", "C7", "C8"], urinals: ["U6", "U7", "U8", "U9"] },
  "SN-F1": { stalls: ["C1", "C2", "C3", "C4", "C5", "C6"], urinals: [] },
  "SN-F2": { stalls: ["C7", "C8", "C9", "C10", "C11", "C12"], urinals: [] },
  "SN-FL1": { stalls: ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"], urinals: [] },
  "SN-A1": { stalls: ["C1"], urinals: [] },
  "SN-FAM1": { stalls: ["C1"], urinals: [] },
  "SN-N1": { stalls: ["C1"], urinals: [] },
};

// Initial occupied state matching the seed (per device).
const INITIAL_OCCUPIED: Record<string, string[]> = {
  "SN-M1": [],
  "SN-M2": ["C6", "C8", "U8", "U9"],
  "SN-F1": [],
  "SN-F2": ["C10", "C11", "C12"],
  "SN-FL1": ["C6", "C7", "C8"],
  "SN-A1": [],
  "SN-FAM1": [],
  "SN-N1": ["C1"],
};

const state: Record<string, Record<string, boolean>> = {};
for (const [deviceId, spec] of Object.entries(DEVICES)) {
  const map: Record<string, boolean> = {};
  for (const label of [...spec.stalls, ...spec.urinals]) {
    map[label] = (INITIAL_OCCUPIED[deviceId] ?? []).includes(label);
  }
  state[deviceId] = map;
}

const client = mqtt.connect(URL, {
  username: USERNAME,
  password: PASSWORD,
  clientId: `asdp-sim-${process.pid}-${Math.random().toString(16).slice(2, 8)}`,
  clean: true,
  reconnectPeriod: 3000,
});

function publishDevice(deviceId: string) {
  const spec = DEVICES[deviceId];
  const payload = {
    deviceId,
    ts: Date.now(),
    fw: "sim-1.0.0",
    stalls: spec.stalls.map((label) => ({
      id: label,
      occupied: state[deviceId][label],
    })),
    urinals: spec.urinals.map((label) => ({
      id: label,
      occupied: state[deviceId][label],
    })),
    battery: Math.round((3.6 + Math.random() * 0.4) * 100) / 100,
    rssi: -40 - Math.floor(Math.random() * 40),
  };
  client.publish(
    telemetryTopic(AIRPORT, deviceId),
    JSON.stringify(payload),
    { qos: 1 },
  );
}

client.on("connect", () => {
  console.log(`[sim] connected to ${URL} (airport=${AIRPORT}, interval=${INTERVAL_MS}ms)`);
  for (const deviceId of Object.keys(DEVICES)) {
    client.publish(deviceStatusTopic(AIRPORT, deviceId), "online", {
      qos: 1,
      retain: true,
    });
    publishDevice(deviceId);
  }
  console.log("[sim] published initial states for all devices");

  setInterval(() => {
    const deviceIds = Object.keys(DEVICES);
    const toggles = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < toggles; i++) {
      const deviceId = deviceIds[Math.floor(Math.random() * deviceIds.length)];
      const spec = DEVICES[deviceId];
      const labels = [...spec.stalls, ...spec.urinals];
      const label = labels[Math.floor(Math.random() * labels.length)];
      state[deviceId][label] = !state[deviceId][label];
      console.log(
        `[sim] ${deviceId} ${label} → ${state[deviceId][label] ? "occupied" : "free"}`,
      );
    }
    for (const deviceId of deviceIds) publishDevice(deviceId);
  }, INTERVAL_MS);
});

client.on("error", (err) => console.error("[sim] error", err.message));
