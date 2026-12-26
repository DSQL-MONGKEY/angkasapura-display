import type { DisplaySnapshot, FacilityKind, MiniZoneState, ZoneNotice, ZoneState, ZoneStatus } from "@/domain/snapshot";
import type { DisplayConfig, SiteConfig, ZoneConfig } from "@/domain/site-config";
import { parseStallAddress } from "@/domain/site-config";

/**
 * Pure snapshot builder — derives the render-ready DisplaySnapshot from the
 * static site config + in-memory device states (aggregator). No database:
 * device states come from retained MQTT telemetry/status.
 */

export type DeviceState = {
  /** label → occupied for all labels the device reported (cubicles + urinals). */
  occupied: Record<string, boolean>;
  /** Device-provided timestamp of the last telemetry (epoch ms). */
  ts: number;
  /** From birth/LWT status topic (true online, false offline, undefined unknown). */
  online?: boolean;
};
export type DeviceStates = Record<string, DeviceState>;

type ZoneComputed = {
  available: number;
  total: number;
  urinalAvailable: number;
  urinalTotal: number;
  status: ZoneStatus;
  updatedAtMs: number;
};

function computeZone(
  zone: ZoneConfig,
  states: DeviceStates,
  now: number,
  staleMs: number,
): ZoneComputed {
  const count = (addrs: string[]) => {
    let available = 0;
    for (const addr of addrs) {
      const { deviceId, label } = parseStallAddress(addr);
      if (states[deviceId]?.occupied[label] === false) available += 1;
    }
    return available;
  };

  const devices = new Set<string>();
  for (const addr of [...zone.cubicles, ...zone.urinals]) {
    devices.add(parseStallAddress(addr).deviceId);
  }

  let ok = devices.size > 0;
  let updatedAtMs = 0;
  for (const deviceId of devices) {
    const st = states[deviceId];
    if (!st) {
      ok = false;
      continue;
    }
    if (st.online === false) ok = false;
    if (now - st.ts > staleMs) ok = false;
    if (st.ts > updatedAtMs) updatedAtMs = st.ts;
  }

  return {
    available: count(zone.cubicles),
    total: zone.cubicles.length,
    urinalAvailable: count(zone.urinals),
    urinalTotal: zone.urinals.length,
    status: ok ? "ok" : "stale",
    updatedAtMs,
  };
}

function zoneState(
  zone: ZoneConfig,
  computed: ZoneComputed,
  notice?: ZoneNotice,
): ZoneState {
  return {
    kind: zone.kind as FacilityKind,
    nameId: zone.nameId,
    nameEn: zone.nameEn,
    available: computed.available,
    total: computed.total,
    urinalAvailable:
      computed.urinalTotal > 0 ? computed.urinalAvailable : undefined,
    urinalTotal: computed.urinalTotal > 0 ? computed.urinalTotal : undefined,
    status: computed.status,
    updatedAt: new Date(Math.max(computed.updatedAtMs, 0)).toISOString(),
    ...(notice ? { notice } : {}),
  };
}

function miniState(c: ZoneComputed | undefined): MiniZoneState | undefined {
  if (!c) return undefined;
  return { available: c.available, total: c.total, status: c.status };
}

/** Zones (by id) a device contributes to — for debounced republishing. */
export function zonesByDevice(config: SiteConfig): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const add = (deviceId: string, zoneId: string) => {
    if (!map.has(deviceId)) map.set(deviceId, new Set());
    map.get(deviceId)!.add(zoneId);
  };
  for (const zone of config.zones) {
    for (const addr of [...zone.cubicles, ...zone.urinals]) {
      add(parseStallAddress(addr).deviceId, zone.id);
    }
  }
  return map;
}

/** Display codes whose slots or nearest links reference any of the zones. */
export function displaysByZones(config: SiteConfig): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const add = (zoneId: string, code: string) => {
    if (!map.has(zoneId)) map.set(zoneId, new Set());
    map.get(zoneId)!.add(code);
  };
  for (const d of config.displays) {
    add(d.slots.MAIN_A, d.code);
    add(d.slots.MAIN_B, d.code);
    add(d.slots.FAC_1 ?? "", d.code);
    add(d.slots.FAC_2 ?? "", d.code);
    add(d.slots.FAC_3 ?? "", d.code);
    for (const link of [d.nearest.LEFT, d.nearest.RIGHT]) {
      if (!link) continue;
      add(link.female ?? "", d.code);
      add(link.male ?? "", d.code);
      add(link.accessible ?? "", d.code);
    }
  }
  map.forEach((set) => set.delete(""));
  return map;
}

export function buildDisplaySnapshot(
  config: SiteConfig,
  code: string,
  states: DeviceStates,
  opts: { now?: number; staleMs: number; notices?: Record<string, ZoneNotice> },
): DisplaySnapshot | null {
  const display: DisplayConfig | undefined = config.displays.find(
    (d) => d.code === code,
  );
  if (!display) return null;
  const now = opts.now ?? Date.now();
  const staleMs = opts.staleMs;
  const notices = opts.notices ?? {};

  const zoneById = new Map(config.zones.map((z) => [z.id, z]));
  const computed = new Map<string, ZoneComputed>();
  for (const zone of config.zones) {
    computed.set(zone.id, computeZone(zone, states, now, staleMs));
  }
  const stateFor = (zoneId: string | undefined): ZoneState | null => {
    if (!zoneId) return null;
    const zone = zoneById.get(zoneId);
    if (!zone) return null;
    return zoneState(zone, computed.get(zoneId)!, notices[zoneId]);
  };

  const mainA = stateFor(display.slots.MAIN_A);
  const mainB = stateFor(display.slots.MAIN_B);
  if (!mainA || !mainB) return null;

  const facilities = [
    stateFor(display.slots.FAC_1),
    stateFor(display.slots.FAC_2),
    stateFor(display.slots.FAC_3),
  ].filter((z): z is ZoneState => z !== null);

  const nearest = (dir: "LEFT" | "RIGHT") => {
    const link = display.nearest[dir];
    if (!link) return null;
    return {
      walkMinutes: link.walkMinutes,
      female: miniState(link.female ? computed.get(link.female) : undefined),
      male: miniState(link.male ? computed.get(link.male) : undefined),
      accessible: miniState(
        link.accessible ? computed.get(link.accessible) : undefined,
      ),
    };
  };

  return {
    code: display.code,
    header: {
      titleId: display.titleId,
      titleEn: display.titleEn,
      airportTitle: config.site.airportTitle,
      airportSubtitle: config.site.airportSubtitle,
      airportTagline: config.site.tagline ?? null,
      terminalId: display.terminalId,
      terminalEn: display.terminalEn,
      floorId: display.floorId,
      floorEn: display.floorEn,
    },
    mainA,
    mainB,
    facilities,
    nearestLeft: nearest("LEFT"),
    nearestRight: nearest("RIGHT"),
    generatedAt: new Date(now).toISOString(),
  };
}
