/**
 * Validates the per-machine site config (config/site.json or SITE_CONFIG_PATH).
 * Run: bun run config:check
 */
import { readFileSync } from "node:fs";
import { SiteConfigSchema } from "../src/domain/site-config";
import { siteConfigPath } from "../src/lib/site-config";

const p = siteConfigPath();
try {
  const raw = JSON.parse(readFileSync(p, "utf8"));
  const cfg = SiteConfigSchema.parse(raw);
  const devices = new Set<string>();
  let stalls = 0;
  for (const z of cfg.zones) {
    stalls += z.cubicles.length + z.urinals.length;
    for (const a of [...z.cubicles, ...z.urinals]) devices.add(a.split(":")[0]);
  }
  console.log(`CONFIG OK: ${p}`);
  console.log(
    `  site=${cfg.site.code} zones=${cfg.zones.length} displays=${cfg.displays.length} devices=${devices.size} stall-addresses=${stalls}`,
  );
  for (const d of cfg.displays) {
    console.log(
      `  display ${d.code}: MAIN_A=${d.slots.MAIN_A} MAIN_B=${d.slots.MAIN_B} fac=[${[d.slots.FAC_1, d.slots.FAC_2, d.slots.FAC_3].filter(Boolean).join(",")}]`,
    );
  }
} catch (err) {
  console.error(`CONFIG INVALID: ${p}`);
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
