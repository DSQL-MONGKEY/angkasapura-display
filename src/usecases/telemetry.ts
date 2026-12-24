import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { TelemetryPayload } from "@/domain/telemetry";

export type ProcessTelemetryResult = {
  affectedZoneIds: string[];
  matched: number;
  unmatched: string[];
  unknownDevice: boolean;
};

/**
 * Applies one telemetry message to the database: updates stall occupancy,
 * recomputes zone availability caches, and marks the sensor as seen.
 * Pure data layer — the caller (worker or HTTP ingest route) decides how to
 * notify subscribers afterwards.
 */
export async function processTelemetry(
  prisma: PrismaClient,
  payload: TelemetryPayload,
  receivedAt: Date,
): Promise<ProcessTelemetryResult> {
  const device = await prisma.sensorDevice.findUnique({
    where: { id: payload.deviceId },
    include: { stalls: true },
  });
  if (!device) {
    return { affectedZoneIds: [], matched: 0, unmatched: [], unknownDevice: true };
  }

  const readings = [
    ...payload.stalls.map((r) => ({ ...r, kind: "CUBICLE" as const })),
    ...payload.urinals.map((r) => ({ ...r, kind: "URINAL" as const })),
  ];

  const unmatched: string[] = [];
  const stallUpdates: Prisma.PrismaPromise<unknown>[] = [];
  const affectedZoneIds = new Set<string>();
  let matched = 0;

  for (const reading of readings) {
    const stall = device.stalls.find((s) => s.label === reading.id);
    if (!stall) {
      unmatched.push(reading.id);
      continue;
    }
    matched += 1;
    affectedZoneIds.add(stall.zoneId);
    if (stall.occupied !== reading.occupied) {
      stallUpdates.push(
        prisma.stall.update({
          where: { id: stall.id },
          data: { occupied: reading.occupied },
        }),
      );
    }
  }

  await prisma.$transaction([
    ...stallUpdates,
    prisma.sensorDevice.update({
      where: { id: device.id },
      data: {
        online: true,
        lastSeenAt: receivedAt,
        ...(payload.battery !== undefined ? { battery: payload.battery } : {}),
        ...(payload.rssi !== undefined ? { rssi: payload.rssi } : {}),
        ...(payload.fw !== undefined ? { firmware: payload.fw } : {}),
      },
    }),
  ]);

  await Promise.all(
    [...affectedZoneIds].map((zoneId) =>
      recomputeZoneAvailability(prisma, zoneId, receivedAt),
    ),
  );

  return {
    affectedZoneIds: [...affectedZoneIds],
    matched,
    unmatched,
    unknownDevice: false,
  };
}

/** Recomputes the denormalized availability cache for a zone from its stalls. */
export async function recomputeZoneAvailability(
  prisma: PrismaClient,
  zoneId: string,
  receivedAt?: Date,
) {
  const stalls = await prisma.stall.findMany({ where: { zoneId } });
  const cubicles = stalls.filter((s) => s.kind === "CUBICLE");
  const urinals = stalls.filter((s) => s.kind === "URINAL");
  return prisma.zone.update({
    where: { id: zoneId },
    data: {
      totalStalls: cubicles.length,
      totalUrinals: urinals.length,
      currentAvailable: cubicles.filter((s) => !s.occupied).length,
      currentUrinalAvailable: urinals.filter((s) => !s.occupied).length,
      ...(receivedAt ? { lastTelemetryAt: receivedAt } : {}),
    },
  });
}

/** Displays whose slots or nearest links reference any of the given zones. */
export async function findDisplaysForZones(
  prisma: PrismaClient,
  zoneIds: string[],
): Promise<string[]> {
  if (zoneIds.length === 0) return [];
  const displays = await prisma.display.findMany({
    where: {
      OR: [
        { slots: { some: { zoneId: { in: zoneIds } } } },
        {
          nearest: {
            some: {
              OR: [
                { femaleZoneId: { in: zoneIds } },
                { maleZoneId: { in: zoneIds } },
                { accessibleZoneId: { in: zoneIds } },
              ],
            },
          },
        },
      ],
    },
    select: { code: true },
  });
  return displays.map((d) => d.code);
}
