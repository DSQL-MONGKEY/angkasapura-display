/**
 * MQTT topic contract — see docs/IOT-INTEGRATION.md.
 *
 * Device telemetry : angkasapura/v1/toilet/{airport}/{deviceId}/telemetry
 * Device status    : angkasapura/v1/toilet/{airport}/{deviceId}/status  (retained birth/LWT)
 * Display snapshot : angkasapura/v1/display/{displayCode}              (retained, published by worker)
 */
export const TOPIC_ROOT = "angkasapura/v1";

export const telemetryTopic = (airport: string, deviceId: string) =>
  `${TOPIC_ROOT}/toilet/${airport}/${deviceId}/telemetry`;

export const deviceStatusTopic = (airport: string, deviceId: string) =>
  `${TOPIC_ROOT}/toilet/${airport}/${deviceId}/status`;

export const displayTopic = (code: string) => `${TOPIC_ROOT}/display/${code}`;

export const TELEMETRY_FILTER = `${TOPIC_ROOT}/toilet/+/+/telemetry`;
export const DEVICE_STATUS_FILTER = `${TOPIC_ROOT}/toilet/+/+/status`;

/** Officer chat flags (Telegram/WhatsApp via n8n) → retained status topic. */
export const toiletStatusTopic = (airport: string, zoneId: string) =>
  `${TOPIC_ROOT}/toilet-status/${airport}/${zoneId}`;
export const TOILET_STATUS_FILTER = `${TOPIC_ROOT}/toilet-status/+/+`;

export const AGGREGATOR_STATUS_TOPIC = `${TOPIC_ROOT}/aggregator/status`;

export type DeviceTopicLeaf = "telemetry" | "status";

export function parseDeviceTopic(topic: string): {
  airport: string;
  deviceId: string;
  leaf: DeviceTopicLeaf;
} | null {
  const parts = topic.split("/");
  if (parts.length !== 6) return null;
  const [root, version, kind, airport, deviceId, leaf] = parts;
  if (root !== "angkasapura" || version !== "v1" || kind !== "toilet") return null;
  if (leaf !== "telemetry" && leaf !== "status") return null;
  return { airport, deviceId, leaf };
}
