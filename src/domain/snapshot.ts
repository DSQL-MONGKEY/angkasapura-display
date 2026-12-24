import { z } from "zod";

/**
 * Display snapshot — the single render-ready payload consumed by both the
 * MQTT retained topic and the REST fallback endpoint. Everything the kiosk
 * UI shows lives here; the UI holds no data logic.
 */

export const ZoneStatusSchema = z.enum(["ok", "stale"]);
export type ZoneStatus = z.infer<typeof ZoneStatusSchema>;

export const FacilityKindSchema = z.enum([
  "MALE",
  "FEMALE",
  "ACCESSIBLE",
  "FAMILY",
  "NURSERY",
]);
export type FacilityKind = z.infer<typeof FacilityKindSchema>;

export const ZoneStateSchema = z.object({
  kind: FacilityKindSchema,
  nameId: z.string(),
  nameEn: z.string(),
  available: z.number().int().min(0),
  total: z.number().int().min(0),
  urinalAvailable: z.number().int().min(0).optional(),
  urinalTotal: z.number().int().min(0).optional(),
  status: ZoneStatusSchema,
  updatedAt: z.string(),
});
export type ZoneState = z.infer<typeof ZoneStateSchema>;

export const MiniZoneStateSchema = z.object({
  available: z.number().int().min(0),
  total: z.number().int().min(0),
  status: ZoneStatusSchema,
});
export type MiniZoneState = z.infer<typeof MiniZoneStateSchema>;

export const NearestDirectionSchema = z.object({
  walkMinutes: z.number().int().min(0),
  female: MiniZoneStateSchema.optional(),
  male: MiniZoneStateSchema.optional(),
  accessible: MiniZoneStateSchema.optional(),
});
export type NearestDirection = z.infer<typeof NearestDirectionSchema>;

export const DisplayHeaderSchema = z.object({
  titleId: z.string(),
  titleEn: z.string(),
  airportTitle: z.string(),
  airportSubtitle: z.string(),
  airportTagline: z.string().nullable(),
  terminalId: z.string(),
  terminalEn: z.string(),
  floorId: z.string(),
  floorEn: z.string(),
});
export type DisplayHeader = z.infer<typeof DisplayHeaderSchema>;

export const DisplaySnapshotSchema = z.object({
  code: z.string(),
  header: DisplayHeaderSchema,
  mainA: ZoneStateSchema,
  mainB: ZoneStateSchema,
  facilities: z.array(ZoneStateSchema).max(3),
  nearestLeft: NearestDirectionSchema.nullable(),
  nearestRight: NearestDirectionSchema.nullable(),
  generatedAt: z.string(),
});
export type DisplaySnapshot = z.infer<typeof DisplaySnapshotSchema>;
