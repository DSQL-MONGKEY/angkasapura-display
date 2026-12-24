import type { PrismaClient } from "@/generated/prisma/client";
import type {
  DisplayHeader,
  DisplaySnapshot,
  FacilityKind,
  MiniZoneState,
  NearestDirection,
  ZoneState,
  ZoneStatus,
} from "@/domain/snapshot";

const DEFAULT_STALE_MS = 300_000;

type ZoneLike = {
  kind: string;
  nameId: string;
  nameEn: string;
  totalStalls: number;
  totalUrinals: number;
  currentAvailable: number;
  currentUrinalAvailable: number;
  lastTelemetryAt: Date | null;
};

type SlotName = "MAIN_A" | "MAIN_B" | "FAC_1" | "FAC_2" | "FAC_3";

export function zoneStatus(zone: ZoneLike, staleMs = DEFAULT_STALE_MS): ZoneStatus {
  if (!zone.lastTelemetryAt) return "stale";
  return Date.now() - zone.lastTelemetryAt.getTime() <= staleMs ? "ok" : "stale";
}

export function toZoneState(zone: ZoneLike, staleMs = DEFAULT_STALE_MS): ZoneState {
  return {
    kind: zone.kind as FacilityKind,
    nameId: zone.nameId,
    nameEn: zone.nameEn,
    available: zone.currentAvailable,
    total: zone.totalStalls,
    urinalAvailable: zone.totalUrinals > 0 ? zone.currentUrinalAvailable : undefined,
    urinalTotal: zone.totalUrinals > 0 ? zone.totalUrinals : undefined,
    status: zoneStatus(zone, staleMs),
    updatedAt: (zone.lastTelemetryAt ?? new Date(0)).toISOString(),
  };
}

function toMiniZoneState(zone: ZoneLike, staleMs = DEFAULT_STALE_MS): MiniZoneState {
  return {
    available: zone.currentAvailable,
    total: zone.totalStalls,
    status: zoneStatus(zone, staleMs),
  };
}

function staleMsFromEnv(): number {
  const raw = Number(process.env.ZONE_STALE_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_STALE_MS;
}

/**
 * Reads the display configuration and current zone state from the database
 * and produces the render-ready snapshot. Shared by the REST fallback API
 * and the ingest worker's retained-topic publisher.
 */
export async function buildDisplaySnapshot(
  prisma: PrismaClient,
  code: string,
  opts?: { staleMs?: number },
): Promise<DisplaySnapshot | null> {
  const display = await prisma.display.findUnique({
    where: { code },
    include: {
      airport: true,
      slots: { include: { zone: true } },
      nearest: {
        include: { femaleZone: true, maleZone: true, accessibleZone: true },
      },
    },
  });
  if (!display) return null;

  const staleMs = opts?.staleMs ?? staleMsFromEnv();
  const zoneForSlot = (slot: SlotName) =>
    display.slots.find((s) => s.slot === slot)?.zone;
  const mainA = zoneForSlot("MAIN_A");
  const mainB = zoneForSlot("MAIN_B");
  if (!mainA || !mainB) return null; // incomplete slot configuration

  const facilities = (["FAC_1", "FAC_2", "FAC_3"] as const)
    .map((slot) => zoneForSlot(slot))
    .filter((zone): zone is NonNullable<typeof zone> => zone != null);

  const nearestDirection = (direction: "LEFT" | "RIGHT"): NearestDirection | null => {
    const link = display.nearest.find((n) => n.direction === direction);
    if (!link) return null;
    const out: NearestDirection = { walkMinutes: link.walkMinutes };
    if (link.femaleZone) out.female = toMiniZoneState(link.femaleZone, staleMs);
    if (link.maleZone) out.male = toMiniZoneState(link.maleZone, staleMs);
    if (link.accessibleZone) out.accessible = toMiniZoneState(link.accessibleZone, staleMs);
    return out;
  };

  const header: DisplayHeader = {
    titleId: display.titleId,
    titleEn: display.titleEn,
    airportTitle: display.airport.shortName,
    airportSubtitle: display.airport.subtitle,
    airportTagline: display.airport.tagline ?? null,
    terminalId: display.terminalId,
    terminalEn: display.terminalEn,
    floorId: display.floorId,
    floorEn: display.floorEn,
  };

  return {
    code: display.code,
    header,
    mainA: toZoneState(mainA, staleMs),
    mainB: toZoneState(mainB, staleMs),
    facilities: facilities.map((zone) => toZoneState(zone, staleMs)),
    nearestLeft: nearestDirection("LEFT"),
    nearestRight: nearestDirection("RIGHT"),
    generatedAt: new Date().toISOString(),
  };
}
