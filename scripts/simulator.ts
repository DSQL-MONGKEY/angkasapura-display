/**
 * Sensor node simulator — publishes the telemetry contract from
 * docs/IOT-INTEGRATION.md (RETAINED telemetry + retained online status) so the
 * full pipeline can be validated before real IoT devices exist. Device and
 * label layout comes from the site config (single source with the UI).
 *
 * Run: bun run sim
 */
import mqtt from "mqtt";
import { loadSiteConfig } from "../src/lib/site-config";
import { parseStallAddress } from "../src/domain/site-config";
import { deviceStatusTopic, telemetryTopic } from "../src/infra/mqtt/topics";

const cfg = loadSiteConfig();
const AIRPORT = process.env.SIM_AIRPORT ?? cfg.site.code;
const URL = process.env.SIM_BROKER_URL ?? "mqtt://localhost:1883";
const USERNAME = process.env.MQTT_IOT_USERNAME ?? "iot";
const PASSWORD = process.env.MQTT_IOT_PASSWORD ?? "iot_dev_pw";
const INTERVAL_MS = Number(process.env.SIM_INTERVAL_MS ?? 4000);

// deviceId → { stalls: [labels], urinals: [labels] } from the site config.
const devices: Record<string, { stalls: string[]; urinals: string[] }> = {};
for (const z of cfg.zones) {
  for (const a of z.cubicles) {
    const { deviceId, label } = parseStallAddress(a);
    (devices[deviceId] ??= { stalls: [], urinals: [] }).stalls.push(label);
  }
  for (const a of z.urinals) {
    const { deviceId, label } = parseStallAddress(a);
    (devices[deviceId] ??= { stalls: [], urinals: [] }).urinals.push(label);
  }
}

const state: Record<string, Record<string, boolean>> = {};
const initialOccupied: Record<string, string[]> = {
  "SN-M1": [],
  "SN-M2": ["C6", "C8", "U8", "U9"],
  "SN-F1": [],
  "SN-F2": ["C10", "C11", "C12"],
  "SN-FL1": ["C6", "C7", "C8"],
  "SN-A1": [],
  "SN-FAM1": [],
  "SN-N1": ["C1"],
};
for (const [deviceId, spec] of Object.entries(devices)) {
  const map: Record<string, boolean> = {};
  for (const label of [...spec.stalls, ...spec.urinals]) {
    map[label] = (initialOccupied[deviceId] ?? []).includes(label);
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
  const spec = devices[deviceId];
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
  client.publish(telemetryTopic(AIRPORT, deviceId), JSON.stringify(payload), {
    qos: 1,
    retain: true, // retained: broker stores the last state per device
  });
}

client.on("connect", () => {
  console.log(
    `[sim] connected to ${URL} (airport=${AIRPORT}, devices=${Object.keys(devices).length}, interval=${INTERVAL_MS}ms)`,
  );
  for (const deviceId of Object.keys(devices)) {
    client.publish(deviceStatusTopic(AIRPORT, deviceId), "online", {
      qos: 1,
      retain: true,
    });
    publishDevice(deviceId);
  }
  console.log("[sim] published retained initial states for all devices");

  setInterval(() => {
    const deviceIds = Object.keys(devices);
    const toggles = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < toggles; i++) {
      const deviceId = deviceIds[Math.floor(Math.random() * deviceIds.length)];
      const spec = devices[deviceId];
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
