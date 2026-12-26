import { z } from "zod";

/**
 * Display snapshot — the single render-ready payload consumed by both the
 * MQTT retained topic and the REST fallback endpoint. Everything the kiosk
 * UI shows lives here; the UI holds no data logic.
 */

export const ZoneStatusSchema = z.enum(["ok", "stale"]);
export type ZoneStatus = z.infer<typeof ZoneStatusSchema>;

/** Officer chat flags (Telegram/WhatsApp → n8n → MQTT status topic). */
export const NoticeStatusSchema = z.enum(["CLEANING", "MAINTENANCE", "RENOVATION"]);
export type NoticeStatus = z.infer<typeof NoticeStatusSchema>;

export const NoticeStatusCommandSchema = z.enum([
  "CLEANING",
  "MAINTENANCE",
  "RENOVATION",
  "NORMAL",
]);

export const ZoneNoticeSchema = z.object({
  status: NoticeStatusSchema,
  message: z.string(),
  updatedAt: z.string(),
});
export type ZoneNotice = z.infer<typeof ZoneNoticeSchema>;

/** Default on-screen messages per flag (used when a publisher omits message). */
export const NOTICE_MESSAGES: Record<NoticeStatus, string> = {
  CLEANING: "Sorry for the inconvenience.",
  MAINTENANCE:
    "Out of Order. Sorry for the inconvenience. Please use the nearest restroom",
  RENOVATION:
    "Restroom Closed for Renovation. We apologize for the inconvenience.",
};

/** Badge label shown above the message. */
export const NOTICE_LABELS: Record<NoticeStatus, string> = {
  CLEANING: "CLEANING",
  MAINTENANCE: "OUT OF ORDER",
  RENOVATION: "RENOVATION",
};

/**
 * Retained payload on angkasapura/v1/toilet-status/{airport}/{zoneId}.
 * status NORMAL clears the notice.
 */
export const ToiletNoticePayloadSchema = z.object({
  zoneId: z.string().optional(),
  status: NoticeStatusCommandSchema,
  message: z.string().optional(),
  updatedAt: z.number().optional(),
  source: z.string().optional(),
});
export type ToiletNoticePayload = z.infer<typeof ToiletNoticePayloadSchema>;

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
  /** Active officer notice (cleaning/maintenance/renovation) — badge overlay. */
  notice: ZoneNoticeSchema.optional(),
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
