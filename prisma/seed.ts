/**
 * Seed: one airport, zones with stalls + sensor devices, and two tailored
 * displays (DD.06 Pria–Difabel, DD.07 Wanita–Nursery) as configured in the
 * approved plan. Idempotent: performs a full reset then recreates.
 *
 * Initial occupancy matches the reference signage numbers:
 * Pria 5/8 + Urinal 7/9 · Wanita 9/12 · Difabel 1/1 · Keluarga 1/1 · Laktasi 0/1
 *
 * Run: bun run db:seed
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import type { Direction, SlotKind } from "../src/generated/prisma/client";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

type ZoneSeedSpec = {
  code: string;
  kind: "MALE" | "FEMALE" | "ACCESSIBLE" | "FAMILY" | "NURSERY";
  nameId: string;
  nameEn: string;
  cubicleCount: number;
  urinalCount: number;
  occupiedCubicles: string[];
  occupiedUrinals: string[];
  devices: Array<{ id: string; cubicles: number; urinals: number }>;
};

const ZONES: ZoneSeedSpec[] = [
  {
    code: "MALE",
    kind: "MALE",
    nameId: "Toilet Pria",
    nameEn: "Male Restroom",
    cubicleCount: 8,
    urinalCount: 9,
    occupiedCubicles: ["C4", "C6", "C8"],
    occupiedUrinals: ["U8", "U9"],
    devices: [
      { id: "SN-M1", cubicles: 4, urinals: 5 },
      { id: "SN-M2", cubicles: 4, urinals: 4 },
    ],
  },
  {
    code: "FEMALE",
    kind: "FEMALE",
    nameId: "Toilet Wanita",
    nameEn: "Female Restroom",
    cubicleCount: 12,
    urinalCount: 0,
    occupiedCubicles: ["C10", "C11", "C12"],
    occupiedUrinals: [],
    devices: [
      { id: "SN-F1", cubicles: 6, urinals: 0 },
      { id: "SN-F2", cubicles: 6, urinals: 0 },
    ],
  },
  {
    code: "FEMALE-W",
    kind: "FEMALE",
    nameId: "Toilet Wanita Barat",
    nameEn: "West Female Restroom",
    cubicleCount: 8,
    urinalCount: 0,
    occupiedCubicles: ["C6", "C7", "C8"],
    occupiedUrinals: [],
    devices: [{ id: "SN-FL1", cubicles: 8, urinals: 0 }],
  },
  {
    code: "ACCESSIBLE",
    kind: "ACCESSIBLE",
    nameId: "Toilet Difabel",
    nameEn: "Accessible Restroom",
    cubicleCount: 1,
    urinalCount: 0,
    occupiedCubicles: [],
    occupiedUrinals: [],
    devices: [{ id: "SN-A1", cubicles: 1, urinals: 0 }],
  },
  {
    code: "FAMILY",
    kind: "FAMILY",
    nameId: "Toilet Keluarga",
    nameEn: "Family Restroom",
    cubicleCount: 1,
    urinalCount: 0,
    occupiedCubicles: [],
    occupiedUrinals: [],
    devices: [{ id: "SN-FAM1", cubicles: 1, urinals: 0 }],
  },
  {
    code: "NURSERY",
    kind: "NURSERY",
    nameId: "Ruang Laktasi",
    nameEn: "Nursery Restroom",
    cubicleCount: 1,
    urinalCount: 0,
    occupiedCubicles: ["C1"],
    occupiedUrinals: [],
    devices: [{ id: "SN-N1", cubicles: 1, urinals: 0 }],
  },
];

const DEVICE_LABELS: Record<string, string> = {
  "SN-M1": "Pria A",
  "SN-M2": "Pria B",
  "SN-F1": "Wanita A",
  "SN-F2": "Wanita B",
  "SN-FL1": "Wanita Barat",
  "SN-A1": "Difabel",
  "SN-FAM1": "Keluarga",
  "SN-N1": "Laktasi",
};

type NearestSpec = {
  walkMinutes: number;
  female?: string;
  male?: string;
  accessible?: string;
};

type DisplaySeedSpec = {
  code: string;
  token: string;
  slots: Partial<Record<SlotKind, string>>;
  nearest: Partial<Record<Direction, NearestSpec>>;
};

const DISPLAYS: DisplaySeedSpec[] = [
  {
    code: "DD.06",
    token: process.env.DISPLAY_DD06_TOKEN ?? "dev-token-dd06",
    slots: {
      MAIN_A: "MALE",
      MAIN_B: "ACCESSIBLE",
      FAC_1: "FAMILY",
      FAC_2: "NURSERY",
    },
    nearest: {
      LEFT: {
        walkMinutes: 5,
        female: "FEMALE-W",
        male: "MALE",
        accessible: "ACCESSIBLE",
      },
      RIGHT: {
        walkMinutes: 5,
        female: "FEMALE",
        male: "MALE",
        accessible: "ACCESSIBLE",
      },
    },
  },
  {
    code: "DD.07",
    token: process.env.DISPLAY_DD07_TOKEN ?? "dev-token-dd07",
    slots: {
      MAIN_A: "FEMALE",
      MAIN_B: "NURSERY",
      FAC_1: "ACCESSIBLE",
      FAC_2: "FAMILY",
    },
    nearest: {
      LEFT: {
        walkMinutes: 5,
        female: "FEMALE-W",
        male: "MALE",
        accessible: "ACCESSIBLE",
      },
      RIGHT: {
        walkMinutes: 5,
        female: "FEMALE",
        male: "MALE",
        accessible: "ACCESSIBLE",
      },
    },
  },
  {
    // Combined board — exact composition of the reference signage:
    // Pria + Wanita main cards, 3 facility cards, nearest both directions.
    code: "DD.08",
    token: process.env.DISPLAY_DD08_TOKEN ?? "dev-token-dd08",
    slots: {
      MAIN_A: "MALE",
      MAIN_B: "FEMALE",
      FAC_1: "ACCESSIBLE",
      FAC_2: "FAMILY",
      FAC_3: "NURSERY",
    },
    nearest: {
      LEFT: {
        walkMinutes: 5,
        female: "FEMALE-W",
        male: "MALE",
        accessible: "ACCESSIBLE",
      },
      RIGHT: {
        walkMinutes: 5,
        female: "FEMALE",
        male: "MALE",
        accessible: "ACCESSIBLE",
      },
    },
  },
];

async function main() {
  const airportCode = process.env.SEED_AIRPORT_CODE ?? "SHIA";

  console.log("Resetting tables…");
  await prisma.telemetryEvent.deleteMany();
  await prisma.nearestLink.deleteMany();
  await prisma.displaySlot.deleteMany();
  await prisma.display.deleteMany();
  await prisma.stall.deleteMany();
  await prisma.sensorDevice.deleteMany();
  await prisma.zone.deleteMany();
  await prisma.airport.deleteMany();

  const airport = await prisma.airport.create({
    data: {
      code: airportCode,
      name: "Soekarno-Hatta International Airport",
      shortName: "Soekarno-Hatta",
      subtitle: "International Airport",
      tagline: "your gateway Airports",
    },
  });
  console.log(`Airport ${airport.code} created`);

  const zoneIds: Record<string, string> = {};
  for (const spec of ZONES) {
    const zone = await prisma.zone.create({
      data: {
        airportId: airport.id,
        code: spec.code,
        kind: spec.kind,
        nameId: spec.nameId,
        nameEn: spec.nameEn,
      },
    });
    zoneIds[spec.code] = zone.id;

    const labels = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
    const cubicleLabels = labels("C", spec.cubicleCount);
    const urinalLabels = labels("U", spec.urinalCount);

    // Devices get contiguous sequential slices of the stall labels.
    const assignments: Array<{
      deviceId: string;
      kind: "CUBICLE" | "URINAL";
      labels: string[];
    }> = [];
    let cIdx = 0;
    let uIdx = 0;
    for (const dev of spec.devices) {
      assignments.push({
        deviceId: dev.id,
        kind: "CUBICLE",
        labels: cubicleLabels.slice(cIdx, cIdx + dev.cubicles),
      });
      cIdx += dev.cubicles;
      assignments.push({
        deviceId: dev.id,
        kind: "URINAL",
        labels: urinalLabels.slice(uIdx, uIdx + dev.urinals),
      });
      uIdx += dev.urinals;
    }

    for (const deviceId of new Set(assignments.map((a) => a.deviceId))) {
      await prisma.sensorDevice.create({
        data: {
          id: deviceId,
          airportId: airport.id,
          label: DEVICE_LABELS[deviceId] ?? null,
        },
      });
    }

    for (const assignment of assignments) {
      for (const label of assignment.labels) {
        const occupied =
          assignment.kind === "CUBICLE"
            ? spec.occupiedCubicles.includes(label)
            : spec.occupiedUrinals.includes(label);
        await prisma.stall.create({
          data: {
            zoneId: zone.id,
            kind: assignment.kind,
            label,
            occupied,
            sensorDeviceId: assignment.deviceId,
          },
        });
      }
    }

    await prisma.zone.update({
      where: { id: zone.id },
      data: {
        totalStalls: cubicleLabels.length,
        totalUrinals: urinalLabels.length,
        currentAvailable: cubicleLabels.filter(
          (l) => !spec.occupiedCubicles.includes(l),
        ).length,
        currentUrinalAvailable: urinalLabels.filter(
          (l) => !spec.occupiedUrinals.includes(l),
        ).length,
      },
    });
    console.log(`  zone ${spec.code}: ${cubicleLabels.length} cubicles, ${urinalLabels.length} urinals`);
  }

  for (const spec of DISPLAYS) {
    const display = await prisma.display.create({
      data: {
        code: spec.code,
        airportId: airport.id,
        token: spec.token,
        titleId: "INFORMASI\nKETERSEDIAAN TOILET",
        titleEn: "Restroom Availability Information",
        terminalId: "Terminal Domestik",
        terminalEn: "Domestic Terminal",
        floorId: "Lantai 2",
        floorEn: "2nd Floor",
      },
    });
    for (const [slot, zoneCode] of Object.entries(spec.slots) as Array<[SlotKind, string]>) {
      await prisma.displaySlot.create({
        data: {
          displayId: display.id,
          slot,
          zoneId: zoneIds[zoneCode],
        },
      });
    }
    for (const [direction, link] of Object.entries(spec.nearest) as Array<[Direction, NearestSpec]>) {
      await prisma.nearestLink.create({
        data: {
          displayId: display.id,
          direction,
          walkMinutes: link.walkMinutes,
          femaleZoneId: link.female ? zoneIds[link.female] : null,
          maleZoneId: link.male ? zoneIds[link.male] : null,
          accessibleZoneId: link.accessible ? zoneIds[link.accessible] : null,
        },
      });
    }
    console.log(`Display ${spec.code} created (token: ${spec.token})`);
  }

  console.log("Seed complete ✔");
  console.log("Kiosk URLs:");
  for (const spec of DISPLAYS) {
    console.log(`  http://localhost:3000/tv/${spec.code}?token=${spec.token}`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
