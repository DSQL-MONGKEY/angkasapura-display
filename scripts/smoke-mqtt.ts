/**
 * Smoke test — MQTT security + realtime pipeline acceptance.
 *
 * Covers:
 *  1. authn: unknown credentials rejected
 *  2. ACL: `iot` cannot subscribe (SUBACK 128)
 *  3. ACL: `tv` cannot publish (deny_action=ignore → nothing delivered)
 *  4. retained snapshot delivered to `tv`
 *  5. pipeline: HTTP ingest → worker → DB → updated retained snapshot
 *
 * Prerequisites: docker compose (postgres+emqx), worker running, seeded DB,
 * Next dev/app running on http://localhost:3001 (or APP_BASE_URL).
 * Run: bun scripts/smoke-mqtt.ts
 */
import "dotenv/config";
import type { MqttClient } from "mqtt";
import mqtt from "mqtt";

const HOST = process.env.SMOKE_BROKER_URL ?? "mqtt://localhost:1883";
const APP = process.env.APP_BASE_URL ?? "http://localhost:3000";
const IOT_PASSWORD = process.env.MQTT_IOT_PASSWORD ?? "iot_dev_pw";
const TV_PASSWORD = process.env.MQTT_TV_PASSWORD ?? "tv_dev_pw";
const INGEST_TOKEN = process.env.INGEST_HTTP_TOKEN ?? "";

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

function nextMessage(
  client: MqttClient,
  matchTopic: string,
  timeoutMs: number,
): Promise<string | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      client.removeListener("message", handler);
      resolve(null);
    }, timeoutMs);
    const handler = (topic: string, payload: Buffer) => {
      if (topic === matchTopic) {
        clearTimeout(timer);
        client.removeListener("message", handler);
        resolve(payload.toString());
      }
    };
    client.on("message", handler);
  });
}

async function main() {
  console.log(`smoke: broker=${HOST} app=${APP}`);

  // 1. authn — unknown user must be rejected
  try {
    await connectAs("intruder", "nope", `smoke-bad-${Date.now()}`);
    check("authn: unknown user rejected", false);
  } catch {
    check("authn: unknown user rejected", true);
  }

  // 2. ACL — iot must not receive display snapshots. With deny_action=ignore
  // the SUBACK may still read success, so assert on delivery instead: the
  // worker republishes snapshots every few seconds; nothing must arrive.
  const iot = await connectAs("iot", IOT_PASSWORD, `smoke-iot-${Date.now()}`);
  await new Promise<void>((resolve) => {
    iot.subscribe("angkasapura/v1/display/#", { qos: 1 }, () => resolve());
  });
  const leaked = await nextMessage(
    iot,
    "angkasapura/v1/display/DD.06",
    7000,
  );
  check("ACL: iot receives no display snapshots", leaked === null);

  // 3+4. tv receives retained snapshot; tv publish must not be delivered
  const tv = await connectAs("tv", TV_PASSWORD, `smoke-tv-${Date.now()}`);
  const retainedPromise = nextMessage(
    tv,
    "angkasapura/v1/display/DD.06",
    6000,
  );
  await new Promise<void>((resolve) => {
    tv.subscribe("angkasapura/v1/display/#", { qos: 1 }, () => resolve());
  });
  const retained = await retainedPromise;
  check(
    "retained snapshot delivered to tv",
    retained !== null && (JSON.parse(retained) as { code?: string }).code === "DD.06",
  );

  // tv publish probe: publish to an unused display topic, then subscribe on a
  // second tv client — a leak would deliver the message, deny delivers nothing.
  const probeTopic = "angkasapura/v1/display/SMOKE.TV-PROBE";
  const tv2 = await connectAs("tv", TV_PASSWORD, `smoke-tv2-${Date.now()}`);
  const probePromise = nextMessage(tv2, probeTopic, 1500);
  await new Promise<void>((resolve) => {
    tv2.subscribe(probeTopic, { qos: 1 }, () => resolve());
  });
  tv.publish(probeTopic, "hacked", { qos: 1 });
  const probe = await probePromise;
  check("ACL: tv publish denied (no delivery)", probe === null);

  // 5. pipeline — HTTP ingest → worker → DB → retained snapshot update.
  // Robust against background republishes (staleness sweeps): establish a
  // known-free baseline first, then occupy it and collect all messages in the
  // window, asserting one of them carries available === 0.
  const ingest = async (occupied: boolean) =>
    fetch(`${APP}/api/ingest/telemetry`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-ingest-token": INGEST_TOKEN,
      },
      body: JSON.stringify({
        deviceId: "SN-A1",
        stalls: [{ id: "C1", occupied }],
      }),
    });

  const collect = (
    client: MqttClient,
    topic: string,
    timeoutMs: number,
  ): Promise<string[]> =>
    new Promise((resolve) => {
      const acc: string[] = [];
      const timer = setTimeout(() => {
        client.removeListener("message", handler);
        resolve(acc);
      }, timeoutMs);
      const handler = (t: string, payload: Buffer) => {
        if (t === topic) acc.push(payload.toString());
      };
      client.on("message", handler);
    });

  await ingest(false); // establish free baseline (1/1)
  await collect(tv, "angkasapura/v1/display/DD.06", 1500);

  const ingestRes = await ingest(true);
  const ingestJson = (await ingestRes.json()) as { ok?: boolean };
  check("http ingest accepted", ingestJson.ok === true);

  const messages = await collect(tv, "angkasapura/v1/display/DD.06", 7000);
  const sawZero = messages.some((payload) => {
    const snap = JSON.parse(payload) as { mainB?: { available?: number } };
    return snap.mainB?.available === 0;
  });
  check("worker published updated snapshot via MQTT", sawZero);

  // restore: difabel free again
  await ingest(false);

  iot.end(true);
  tv.end(true);
  tv2.end(true);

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
