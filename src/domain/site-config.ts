import { z } from "zod";

/**
 * Static site configuration (per mini-PC) — replaces the database.
 * Storage: /etc/angkasapura-display/site.json (or SITE_CONFIG_PATH).
 * One identical app image for every site; only this file differs.
 */

const StallAddressSchema = z
  .string()
  .regex(/^[^:\s]+:[^:\s]+$/, 'must be "deviceId:label"');

export const ZoneConfigSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["MALE", "FEMALE", "ACCESSIBLE", "FAMILY", "NURSERY"]),
  nameId: z.string().min(1),
  nameEn: z.string().min(1),
  cubicles: z.array(StallAddressSchema).min(1),
  urinals: z.array(StallAddressSchema).default([]),
});
export type ZoneConfig = z.infer<typeof ZoneConfigSchema>;

export const NearestLinkConfigSchema = z.object({
  walkMinutes: z.number().int().min(0),
  female: z.string().optional(),
  male: z.string().optional(),
  accessible: z.string().optional(),
});
export type NearestLinkConfig = z.infer<typeof NearestLinkConfigSchema>;

export const DisplayConfigSchema = z.object({
  code: z.string().min(1),
  token: z.string().min(1),
  titleId: z.string().min(1),
  titleEn: z.string().min(1),
  terminalId: z.string().min(1),
  terminalEn: z.string().min(1),
  floorId: z.string().min(1),
  floorEn: z.string().min(1),
  slots: z.object({
    MAIN_A: z.string(),
    MAIN_B: z.string(),
    FAC_1: z.string().optional(),
    FAC_2: z.string().optional(),
    FAC_3: z.string().optional(),
  }),
  nearest: z
    .object({
      LEFT: NearestLinkConfigSchema.optional(),
      RIGHT: NearestLinkConfigSchema.optional(),
    })
    .default({}),
});
export type DisplayConfig = z.infer<typeof DisplayConfigSchema>;

export const SiteConfigSchema = z
  .object({
    site: z.object({
      code: z.string().min(1),
      airportTitle: z.string().min(1),
      airportSubtitle: z.string().min(1),
      tagline: z.string().optional(),
    }),
    zones: z.array(ZoneConfigSchema).min(1),
    displays: z.array(DisplayConfigSchema).min(1),
  })
  .superRefine((cfg, ctx) => {
    const zoneIds = new Set(cfg.zones.map((z) => z.id));
    const dupZone = cfg.zones.find(
      (z, i) => cfg.zones.findIndex((x) => x.id === z.id) !== i,
    );
    if (dupZone) {
      ctx.addIssue({ code: "custom", message: `duplicate zone id: ${dupZone.id}` });
    }
    const dupCode = cfg.displays.find(
      (d, i) => cfg.displays.findIndex((x) => x.code === d.code) !== i,
    );
    if (dupCode) {
      ctx.addIssue({ code: "custom", message: `duplicate display code: ${dupCode.code}` });
    }
    const ref = (zoneId: string, where: string) => {
      if (!zoneIds.has(zoneId)) {
        ctx.addIssue({
          code: "custom",
          message: `display references unknown zone "${zoneId}" (${where})`,
        });
      }
    };
    for (const d of cfg.displays) {
      ref(d.slots.MAIN_A, `${d.code}.slots.MAIN_A`);
      ref(d.slots.MAIN_B, `${d.code}.slots.MAIN_B`);
      if (d.slots.FAC_1) ref(d.slots.FAC_1, `${d.code}.slots.FAC_1`);
      if (d.slots.FAC_2) ref(d.slots.FAC_2, `${d.code}.slots.FAC_2`);
      if (d.slots.FAC_3) ref(d.slots.FAC_3, `${d.code}.slots.FAC_3`);
      for (const dir of ["LEFT", "RIGHT"] as const) {
        const link = d.nearest[dir];
        if (!link) continue;
        for (const role of ["female", "male", "accessible"] as const) {
          if (link[role]) ref(link[role]!, `${d.code}.nearest.${dir}.${role}`);
        }
      }
    }
  });
export type SiteConfig = z.infer<typeof SiteConfigSchema>;

/** Split a stall address "deviceId:label". */
export function parseStallAddress(addr: string): {
  deviceId: string;
  label: string;
} {
  const idx = addr.indexOf(":");
  return { deviceId: addr.slice(0, idx), label: addr.slice(idx + 1) };
}
