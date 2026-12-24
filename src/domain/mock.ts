import type { DisplaySnapshot } from "./snapshot";

/**
 * Mock snapshot — pixel-reference for the fidelity loop, mirroring the
 * approved signage reference exactly (combined board, reference numbers).
 */
export const mockDisplaySnapshot: DisplaySnapshot = {
  code: "DD.06",
  header: {
    titleId: "INFORMASI\nKETERSEDIAAN TOILET",
    titleEn: "Restroom Availability Information",
    airportTitle: "Soekarno-Hatta",
    airportSubtitle: "International Airport",
    airportTagline: "your gateway Airports",
    terminalId: "Terminal Domestik",
    terminalEn: "Domestic Terminal",
    floorId: "Lantai 2",
    floorEn: "2nd Floor",
  },
  mainA: {
    kind: "MALE",
    nameId: "Toilet Pria",
    nameEn: "Male Restroom",
    available: 5,
    total: 8,
    urinalAvailable: 7,
    urinalTotal: 9,
    status: "ok",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  mainB: {
    kind: "FEMALE",
    nameId: "Toilet Wanita",
    nameEn: "Female Restroom",
    available: 9,
    total: 12,
    status: "ok",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  facilities: [
    {
      kind: "ACCESSIBLE",
      nameId: "Toilet Difabel",
      nameEn: "Accessible Restroom",
      available: 1,
      total: 1,
      status: "ok",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    {
      kind: "FAMILY",
      nameId: "Toilet Keluarga",
      nameEn: "Family Restroom",
      available: 1,
      total: 1,
      status: "ok",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    {
      kind: "NURSERY",
      nameId: "Ruang Laktasi",
      nameEn: "Nursery Restroom",
      available: 0,
      total: 1,
      status: "ok",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  nearestLeft: {
    walkMinutes: 5,
    female: { available: 5, total: 8, status: "ok" },
    male: { available: 5, total: 8, status: "ok" },
    accessible: { available: 1, total: 1, status: "ok" },
  },
  nearestRight: {
    walkMinutes: 5,
    female: { available: 9, total: 12, status: "ok" },
    male: { available: 5, total: 8, status: "ok" },
    accessible: { available: 1, total: 1, status: "ok" },
  },
  generatedAt: "2026-01-01T00:00:00.000Z",
};
