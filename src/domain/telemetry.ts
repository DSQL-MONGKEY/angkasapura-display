import { z } from "zod";

/**
 * MQTT telemetry contract — see docs/IOT-INTEGRATION.md.
 * One message per sensor node, containing a full snapshot of its stall
 * readings. The worker maps readings onto stalls by label.
 */

export const StallReadingSchema = z.object({
  id: z.string().min(1),
  occupied: z.boolean(),
});
export type StallReading = z.infer<typeof StallReadingSchema>;

export const TelemetryPayloadSchema = z.object({
  deviceId: z.string().min(1),
  /** Epoch milliseconds; optional, server time is used when absent. */
  ts: z.number().int().optional(),
  fw: z.string().optional(),
  stalls: z.array(StallReadingSchema).default([]),
  urinals: z.array(StallReadingSchema).default([]),
  battery: z.number().optional(),
  rssi: z.number().int().optional(),
});
export type TelemetryPayload = z.infer<typeof TelemetryPayloadSchema>;

export const DeviceStatusSchema = z.enum(["online", "offline"]);
export type DeviceStatus = z.infer<typeof DeviceStatusSchema>;
