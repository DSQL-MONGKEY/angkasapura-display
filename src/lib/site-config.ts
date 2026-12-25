import { readFileSync } from "node:fs";
import path from "node:path";
import { SiteConfigSchema, type SiteConfig } from "@/domain/site-config";

/**
 * Server-side site config loader.
 * Path precedence: SITE_CONFIG_PATH → /etc/angkasapura-display/site.json →
 * ./config/site.json (dev). Read per call (config edits need no rebuild).
 */
export function siteConfigPath(): string {
  return (
    process.env.SITE_CONFIG_PATH ||
    (process.env.NODE_ENV === "production"
      ? "/etc/angkasapura-display/site.json"
      : path.join(process.cwd(), "config", "site.json"))
  );
}

export function loadSiteConfig(): SiteConfig {
  const raw = readFileSync(siteConfigPath(), "utf8");
  return SiteConfigSchema.parse(JSON.parse(raw));
}

export type PublicDisplay = {
  code: string;
  terminalId: string;
  floorId: string;
};

/** Validates the kiosk token for a display code (page access). */
export function findDisplayForPage(
  code: string,
  token: string,
): { ok: true; display: PublicDisplay } | { ok: false } {
  const cfg = loadSiteConfig();
  const display = cfg.displays.find((d) => d.code === code);
  if (!display || display.token !== token) return { ok: false };
  return {
    ok: true,
    display: {
      code: display.code,
      terminalId: display.terminalId,
      floorId: display.floorId,
    },
  };
}

export function listDisplays(): PublicDisplay[] {
  try {
    return loadSiteConfig().displays.map((d) => ({
      code: d.code,
      terminalId: d.terminalId,
      floorId: d.floorId,
    }));
  } catch {
    return [];
  }
}
