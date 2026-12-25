/**
 * Smoke test — MQTT-only architecture acceptance (no database).
 *
 * Covers:
 *  1. authn: unknown credentials rejected
 *  2. ACL: `iot` receives no display snapshots
 *  3. retained display snapshot delivered to a fresh `tv` subscriber
 *  4. ACL: `tv` cannot publish (nothing delivered)
 *  5. pipeline: retained telemetry (iot) → aggregator → updated retained
 *     display snapshot for a fresh tv subscriber
 *  6. retained recovery: a fresh subscriber gets the last telemetry from EMQX
 *  7. aggregator heartbeat retained ("online")
 *
 * Prereqs: EMQX running (docker compose up -d emqx), aggregator running,
 * valid site config. Run: bun scripts/smoke-mqtt.ts
 */
import mqtt from "mqtt";
import type { MqttClient } from "mqtt";
import { loadSiteConfig } from "../src/lib/site-config";
import {
  AGGREGATOR_STATUS_TOPIC,
  displayTopic,
  telemetryTopic,
} from "../src/infra/mqtt/topics";

const HOST = process.env.SMOKE_BROKER_URL ?? "mqtt://localhost:1883";
const IOT_PASSWORD = process.env.MQTT_IOT_PASSWORD ?? "iot_dev_pw";
const TV_PASSWORD = process.env.MQTT_TV_PASSWORD ?? "tv_dev_pw";
const INGEST_USER = process.env.MQTT_INGEST_USERNAME ?? "svc-ingest";
const INGEST_PASSWORD = process.env.MQTT_INGEST_PASSWORD ?? "ingest_dev_pw";

const cfg = loadSiteConfig();
const AIRPORT = cfg.site.code;
// DD.06 MAIN_B = ACCESSIBLE zone (single toilet, device SN-A1:C1 in template)
const DISPLAY_CODE = "DD.06";
const DISPLAY_TOPIC = displayTopic(DISPLAY_CODE);
const DEVICE_ID = "SN-A1";
const TELEMETRY_TOPIC = telemetryTopic(AIRPORT, DEVICE_ID);

let failures = 0;
function check(name: string, ok: boolean, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}`);
  if (!ok) failures += 1;
}

function connectAs(
  user: string,
  password: string,
  clientId: string,
): Promise<MqttClient> {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(HOST, {
      username: user,
      password,
      clientId,
      clean: true,
      connectTimeout: 5000,
      reconnectPeriod: 0,
    });
    client.on("connect", () => resolve(client));
    client.on("error", (err) => reject(err));
  });
}

function collect(
  client: MqttClient,
  topic: string,
  timeoutMs: number,
): Promise<string[]> {
  return new Promise((resolve) => {
    const acc: string[] = [];
    const handler = (t: string, payload: Buffer) => {
      if (t === topic) acc.push(payload.toString());
    };
    client.on("message", handler);
    setTimeout(() => {
      client.removeListener("message", handler);
      resolve(acc);
    }, timeoutMs);
  });
}

function waitFor(
  client: MqttClient,
  topic: string,
  timeoutMs: number,
  match: (payload: string) => boolean,
): Promise<string | null> {
  return new Promise((resolve) => {
    const handler = (t: string, payload: Buffer) => {
      if (t !== topic) return;
      const text = payload.toString();
      if (match(text)) {
        clearTimeout(timer);
        client.removeListener("message", handler);
        resolve(text);
      }
    };
    const timer = setTimeout(() => {
      client.removeListener("message", handler);
      resolve(null);
    }, timeoutMs);
    client.on("message", handler);
  });
}

const telemetry = (occupied: boolean) =>
  JSON.stringify({
    deviceId: DEVICE_ID,
    ts: Date.now(),
    fw: "smoke-test",
    stalls: [{ id: "C1", occupied }],
  });

async function main() {
  console.log(
    `smoke: broker=${HOST} site=${AIRPORT} display=${DISPLAY_CODE} device=${DEVICE_ID}`,
  );

  // 1. authn
  try {
    await connectAs("intruder", "nope", `smoke-bad-${Date.now()}`);
    check("authn: unknown user rejected", false);
  } catch {
    check("authn: unknown user rejected", true);
  }

  // 2. ACL — iot must not receive display snapshots
  const iot = await connectAs("iot", IOT_PASSWORD, `smoke-iot-${Date.now()}`);
  await new Promise<void>((resolve) => {
    iot.subscribe("angkasapura/v1/display/#", { qos: 1 }, () => resolve());
  });

  // 3. fresh tv subscriber receives the retained display snapshot
  const tv = await connectAs("tv", TV_PASSWORD, `smoke-tv-${Date.now()}`);
  const retainedPromise = waitFor(
    tv,
    DISPLAY_TOPIC,
    6000,
    (p) => {
      try {
        return JSON.parse(p).code === DISPLAY_CODE;
      } catch {
        return false;
      }
    },
  );
  await new Promise<void>((resolve) => {
    tv.subscribe(DISPLAY_TOPIC, { qos: 1 }, () => resolve());
  });
  const retained = await retainedPromise;
  check("retained display snapshot delivered to fresh tv", retained !== null);

  const leaked = await collect(iot, DISPLAY_TOPIC, 1200);
  check("ACL: iot receives no display snapshots", leaked.length === 0);

  // 4. ACL — tv publish denied
  const probeTopic = "angkasapura/v1/display/SMOKE.TV-PROBE";
  const tv2 = await connectAs("tv", TV_PASSWORD, `smoke-tv2-${Date.now()}`);
  const probePromise = collect(tv2, probeTopic, 1500);
  await new Promise<void>((resolve) => {
    tv2.subscribe(probeTopic, { qos: 1 }, () => resolve());
  });
  tv.publish(probeTopic, "hacked", { qos: 1 });
  const probe = await probePromise;
  check("ACL: tv publish denied (no delivery)", probe.length === 0);

  // 5. pipeline — retained telemetry drives an updated retained snapshot,
  // observed by a FRESH subscriber (no prior state, no DB involved)
  const mainBAvailable = (p: string) => {
    try {
      return (JSON.parse(p) as { mainB?: { available?: number } }).mainB
        ?.available;
    } catch {
      return undefined;
    }
  };
  const waitAvail = (want: number) => {
    const fresh = waitFor(
      tv,
      DISPLAY_TOPIC,
      8000,
      (p) => mainBAvailable(p) === want,
    );
    return fresh;
  };

  let expectNext = waitAvail(1); // ensure free baseline
  iot.publish(TELEMETRY_TOPIC, telemetry(false), { qos: 1, retain: true });
  check("baseline (available=1) reachable", (await expectNext) !== null);

  expectNext = waitAvail(0);
  iot.publish(TELEMETRY_TOPIC, telemetry(true), { qos: 1, retain: true });
  check(
    "retained telemetry → aggregator → updated display snapshot",
    (await expectNext) !== null,
  );

  // 6. retained recovery — a NEW subscriber gets the last telemetry from EMQX
  const ing = await connectAs(
    INGEST_USER,
    INGEST_PASSWORD,
    `smoke-ing-${Date.now()}`,
  );
  const retainedTelemetry = waitFor(
    ing,
    TELEMETRY_TOPIC,
    4000,
    (p) => {
      try {
        return JSON.parse(p).deviceId === DEVICE_ID;
      } catch {
        return false;
      }
    },
  );
  await new Promise<void>((resolve) => {
    ing.subscribe(TELEMETRY_TOPIC, { qos: 1 }, () => resolve());
  });
  check(
    "retained telemetry replayed to fresh subscriber (recovery source)",
    (await retainedTelemetry) !== null,
  );

  // 7. aggregator heartbeat retained
  const statusPromise = waitFor(
    ing,
    AGGREGATOR_STATUS_TOPIC,
    4000,
    (p) => p === "online",
  );
  await new Promise<void>((resolve) => {
    ing.subscribe(AGGREGATOR_STATUS_TOPIC, { qos: 1 }, () => resolve());
  });
  check(
    "aggregator heartbeat retained online",
    (await statusPromise) !== null,
  );

  // restore baseline: difabel free again
  iot.publish(TELEMETRY_TOPIC, telemetry(false), { qos: 1, retain: true });
  await new Promise((r) => setTimeout(r, 800));

  iot.end(true);
  tv.end(true);
  tv2.end(true);
  ing.end(true);

  if (failures > 0) {
    console.error(`smoke: ${failures} failure(s)`);
    process.exit(1);
  }
  console.log("smoke: all checks passed ✔");
  process.exit(0);
}

main().catch((err) => {
  console.error("smoke error:", err);
  process.exit(1);
});
