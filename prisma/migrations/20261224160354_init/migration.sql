-- CreateEnum
CREATE TYPE "FacilityKind" AS ENUM ('MALE', 'FEMALE', 'ACCESSIBLE', 'FAMILY', 'NURSERY');

-- CreateEnum
CREATE TYPE "StallKind" AS ENUM ('CUBICLE', 'URINAL');

-- CreateEnum
CREATE TYPE "SlotKind" AS ENUM ('MAIN_A', 'MAIN_B', 'FAC_1', 'FAC_2', 'FAC_3');

-- CreateEnum
CREATE TYPE "Direction" AS ENUM ('LEFT', 'RIGHT');

-- CreateTable
CREATE TABLE "Airport" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL DEFAULT '',
    "tagline" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Airport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Zone" (
    "id" TEXT NOT NULL,
    "airportId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "FacilityKind" NOT NULL,
    "nameId" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "totalStalls" INTEGER NOT NULL DEFAULT 0,
    "totalUrinals" INTEGER NOT NULL DEFAULT 0,
    "currentAvailable" INTEGER NOT NULL DEFAULT 0,
    "currentUrinalAvailable" INTEGER NOT NULL DEFAULT 0,
    "lastTelemetryAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Zone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Stall" (
    "id" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "kind" "StallKind" NOT NULL,
    "label" TEXT NOT NULL,
    "occupied" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "sensorDeviceId" TEXT,

    CONSTRAINT "Stall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SensorDevice" (
    "id" TEXT NOT NULL,
    "airportId" TEXT NOT NULL,
    "label" TEXT,
    "online" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" TIMESTAMP(3),
    "battery" DOUBLE PRECISION,
    "rssi" INTEGER,
    "firmware" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SensorDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelemetryEvent" (
    "id" BIGSERIAL NOT NULL,
    "deviceId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TelemetryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Display" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "airportId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "titleId" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "terminalId" TEXT NOT NULL,
    "terminalEn" TEXT NOT NULL,
    "floorId" TEXT NOT NULL,
    "floorEn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Display_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DisplaySlot" (
    "id" TEXT NOT NULL,
    "displayId" TEXT NOT NULL,
    "slot" "SlotKind" NOT NULL,
    "zoneId" TEXT NOT NULL,

    CONSTRAINT "DisplaySlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NearestLink" (
    "id" TEXT NOT NULL,
    "displayId" TEXT NOT NULL,
    "direction" "Direction" NOT NULL,
    "walkMinutes" INTEGER NOT NULL,
    "femaleZoneId" TEXT,
    "maleZoneId" TEXT,
    "accessibleZoneId" TEXT,

    CONSTRAINT "NearestLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Airport_code_key" ON "Airport"("code");

-- CreateIndex
CREATE INDEX "Zone_airportId_kind_idx" ON "Zone"("airportId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "Zone_airportId_code_key" ON "Zone"("airportId", "code");

-- CreateIndex
CREATE INDEX "Stall_sensorDeviceId_idx" ON "Stall"("sensorDeviceId");

-- CreateIndex
CREATE UNIQUE INDEX "Stall_zoneId_label_key" ON "Stall"("zoneId", "label");

-- CreateIndex
CREATE INDEX "SensorDevice_airportId_idx" ON "SensorDevice"("airportId");

-- CreateIndex
CREATE INDEX "TelemetryEvent_receivedAt_idx" ON "TelemetryEvent"("receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Display_code_key" ON "Display"("code");

-- CreateIndex
CREATE UNIQUE INDEX "DisplaySlot_displayId_slot_key" ON "DisplaySlot"("displayId", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "NearestLink_displayId_direction_key" ON "NearestLink"("displayId", "direction");

-- AddForeignKey
ALTER TABLE "Zone" ADD CONSTRAINT "Zone_airportId_fkey" FOREIGN KEY ("airportId") REFERENCES "Airport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Stall" ADD CONSTRAINT "Stall_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Stall" ADD CONSTRAINT "Stall_sensorDeviceId_fkey" FOREIGN KEY ("sensorDeviceId") REFERENCES "SensorDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SensorDevice" ADD CONSTRAINT "SensorDevice_airportId_fkey" FOREIGN KEY ("airportId") REFERENCES "Airport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Display" ADD CONSTRAINT "Display_airportId_fkey" FOREIGN KEY ("airportId") REFERENCES "Airport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisplaySlot" ADD CONSTRAINT "DisplaySlot_displayId_fkey" FOREIGN KEY ("displayId") REFERENCES "Display"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DisplaySlot" ADD CONSTRAINT "DisplaySlot_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NearestLink" ADD CONSTRAINT "NearestLink_displayId_fkey" FOREIGN KEY ("displayId") REFERENCES "Display"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NearestLink" ADD CONSTRAINT "NearestLink_femaleZoneId_fkey" FOREIGN KEY ("femaleZoneId") REFERENCES "Zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NearestLink" ADD CONSTRAINT "NearestLink_maleZoneId_fkey" FOREIGN KEY ("maleZoneId") REFERENCES "Zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NearestLink" ADD CONSTRAINT "NearestLink_accessibleZoneId_fkey" FOREIGN KEY ("accessibleZoneId") REFERENCES "Zone"("id") ON DELETE SET NULL ON UPDATE CASCADE;
