"use client";

import { AnimatedNumber } from "@/components/display/AnimatedNumber";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  UrinalIcon,
  WheelchairIcon,
  ZoneIcon,
  FemaleIcon,
  MaleIcon,
} from "@/components/display/icons";
import type {
  DisplaySnapshot,
  MiniZoneState,
  ZoneState,
} from "@/domain/snapshot";
import type { ConnectionMode } from "@/hooks/useDisplaySnapshot";
import { cn } from "@/lib/cn";

/* ---------- helpers ---------- */

function labelsFor(available: number) {
  const depleted = available === 0;
  return {
    depleted,
    id: depleted ? "Tidak Tersedia" : "Tersedia",
    en: depleted ? "Unavailable" : "Available",
  };
}

/* ---------- building blocks ---------- */

function SectionHeading({
  titleId,
  titleEn,
  className,
}: {
  titleId: string;
  titleEn: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <h2 className="text-[35px] font-extrabold leading-[1.15]">{titleId}</h2>
      <p className="mt-[2px] text-[26px] font-normal italic leading-[1.15] text-white/90">
        {titleEn}
      </p>
    </div>
  );
}

function MainZoneCard({ zone }: { zone: ZoneState }) {
  const { depleted, id, en } = labelsFor(zone.available);
  const degraded = depleted || zone.status !== "ok";
  const hasUrinal = zone.urinalTotal !== undefined && zone.urinalTotal > 0;

  return (
    <div className="glass flex h-[310px] flex-col p-[28px]">
      <div className="flex flex-1 items-center gap-[22px]">
        <ZoneIcon
          kind={zone.kind}
          className={cn(
            "shrink-0",
            zone.kind === "ACCESSIBLE"
              ? "h-[122px] w-[122px]"
              : "h-[136px] w-[110px]",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[29px] font-bold leading-[1.12]">
            {zone.nameId}
          </div>
          <div className="truncate text-[24px] font-normal italic leading-[1.18] text-white/90">
            {zone.nameEn}
          </div>
          <div className="mt-[6px] flex items-center gap-[20px]">
            <AnimatedNumber
              value={zone.available}
              className={cn(
                "text-[100px] font-extrabold leading-none",
                degraded && "text-amber",
              )}
            />
            <div className="leading-tight">
              <div
                className={cn(
                  "whitespace-nowrap text-[25px] font-bold",
                  depleted && "text-amber",
                )}
              >
                {id}
              </div>
              <div className="text-[21px] font-normal italic text-white/90">{en}</div>
            </div>
          </div>
        </div>
      </div>

      {hasUrinal && (
        <div className="mt-[10px] flex items-center gap-[12px] border-t-2 border-white/40 pt-[14px]">
          <UrinalIcon className="h-[36px] w-[28px] shrink-0" />
          <div className="leading-tight">
            <div className="text-[23px] font-semibold">Urinal</div>
            <div className="text-[19px] font-normal italic text-white/90">Urinals</div>
          </div>
          <div className="ml-auto flex items-center gap-[12px]">
            <AnimatedNumber
              key={zone.urinalAvailable}
              value={zone.urinalAvailable ?? 0}
              className="animate-pulse-in text-[42px] font-extrabold leading-none"
            />
            <div className="leading-tight">
              <div className="text-[16px] font-semibold">
                {(zone.urinalAvailable ?? 0) === 0 ? "Tidak Tersedia" : "Tersedia"}
              </div>
              <div className="text-[14px] font-normal italic text-white/90">
                {(zone.urinalAvailable ?? 0) === 0 ? "Unavailable" : "Available"}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FacilityCard({ zone }: { zone: ZoneState }) {
  const { depleted, id, en } = labelsFor(zone.available);
  const degraded = depleted || zone.status !== "ok";

  return (
    <div className="glass-soft flex h-[320px] flex-col p-[26px]">
      <ZoneIcon
        kind={zone.kind}
        className={cn(
          zone.kind === "ACCESSIBLE"
            ? "h-[68px] w-[68px]"
            : zone.kind === "FAMILY"
              ? "h-[64px] w-[64px]"
              : "h-[60px] w-[60px]",
        )}
      />
      <div className="mt-auto">
        <div className="truncate text-[27px] font-bold leading-[1.18]">{zone.nameId}</div>
        <div className="truncate text-[23px] font-normal italic leading-[1.22] text-white/90">
          {zone.nameEn}
        </div>
        <div className="mt-[14px] flex items-center justify-end gap-[16px]">
          <AnimatedNumber
            value={zone.available}
            className={cn(
              "text-[46px] font-extrabold leading-none",
              degraded && "text-amber",
            )}
          />
          <div className="leading-tight">
            <div className={cn("text-[17px] font-bold", depleted && "text-amber")}>
              {id}
            </div>
            <div className="text-[15px] font-normal italic text-white/90">{en}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NearestMetric({
  icon,
  data,
}: {
  icon: React.ReactNode;
  data?: MiniZoneState;
}) {
  if (!data) return null;
  const depleted = data.available === 0;
  return (
    <div className="flex items-center gap-[16px]">
      {icon}
      <AnimatedNumber
        value={data.available}
        className={cn(
          "text-[44px] font-extrabold leading-none",
          depleted && "text-amber",
        )}
      />
      <div className="leading-tight">
        <div
          className={cn(
            "whitespace-nowrap text-[16px] font-semibold",
            depleted && "text-amber",
          )}
        >
          {depleted ? "Tidak Tersedia" : "Tersedia"}
        </div>
        <div className="text-[14px] font-normal italic text-white/90">
          {depleted ? "Unavailable" : "Available"}
        </div>
      </div>
    </div>
  );
}

function NearestCard({
  direction,
  data,
}: {
  direction: "left" | "right";
  data: DisplaySnapshot["nearestLeft"];
}) {
  if (!data) return null;
  return (
    <div className="glass-soft flex h-[210px] items-center gap-[26px] px-[36px]">
      {direction === "left" ? (
        <ArrowLeftIcon className="h-[62px] w-[112px] shrink-0" />
      ) : (
        <ArrowRightIcon className="h-[62px] w-[112px] shrink-0" />
      )}
      <div className="flex shrink-0 items-start gap-[10px]">
        <span className="text-[58px] font-extrabold leading-none">
          {data.walkMinutes}
        </span>
        <div className="flex flex-col pt-[4px]">
          <span className="text-[32px] font-bold leading-[1.02]">Menit</span>
          <span className="text-[22px] font-normal italic text-white/90">Mins</span>
        </div>
      </div>
      <div className="h-[104px] w-[2px] shrink-0 rounded-full bg-white/90" />
      <div className="flex flex-1 items-center justify-between pr-[8px]">
        <NearestMetric
          icon={<FemaleIcon className="h-[52px] w-[42px]" />}
          data={data.female}
        />
        <NearestMetric
          icon={<MaleIcon className="h-[52px] w-[42px]" />}
          data={data.male}
        />
        <NearestMetric
          icon={<WheelchairIcon className="h-[52px] w-[52px]" />}
          data={data.accessible}
        />
      </div>
    </div>
  );
}

function StatusDot({ mode }: { mode: ConnectionMode }) {
  const color =
    mode === "live" ? "#4ade80" : mode === "fallback" ? "var(--c-amber)" : "#f87171";
  return (
    <div
      className="absolute bottom-[30px] left-[64px] flex items-center gap-[10px]"
      aria-hidden
    >
      <span
        className="h-[12px] w-[12px] rounded-full"
        style={{ background: color, boxShadow: `0 0 10px ${color}` }}
      />
    </div>
  );
}

/* ---------- full view ---------- */

export function DisplayView({
  snapshot,
  connection,
}: {
  snapshot: DisplaySnapshot;
  connection: ConnectionMode;
}) {
  const { header } = snapshot;
  const facilityCols =
    snapshot.facilities.length >= 3
      ? "grid-cols-3"
      : snapshot.facilities.length === 2
        ? "grid-cols-2"
        : "grid-cols-1";

  return (
    <div className="relative flex h-full flex-col px-[64px] pb-[44px] pt-[64px] text-white">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="whitespace-pre-line text-[48px] font-extrabold leading-[1.14] tracking-[0.01em]">
            {header.titleId}
          </h1>
          <p className="mt-[2px] text-[28px] font-normal italic text-white/90">
            {header.titleEn}
          </p>
        </div>
        <div className="pt-[4px] text-right leading-tight">
          <div className="text-[30px] font-bold">{header.airportTitle}</div>
          <div className="text-[30px] font-medium">{header.airportSubtitle}</div>
          {header.airportTagline && (
            <div className="mt-[3px] text-[13px] font-medium text-white/75">
              {header.airportTagline}
            </div>
          )}
        </div>
      </div>

      {/* Location */}
      <div className="mt-[38px] flex items-center gap-[34px]">
        <div>
          <div className="text-[31px] font-bold leading-[1.2]">{header.terminalId}</div>
          <div className="text-[26px] font-normal italic leading-[1.2] text-white/90">
            {header.terminalEn}
          </div>
        </div>
        <div className="h-[80px] w-[2px] rounded-full bg-white/90" />
        <div>
          <div className="text-[31px] font-bold leading-[1.2]">{header.floorId}</div>
          <div className="text-[26px] font-normal italic leading-[1.2] text-white/90">
            {header.floorEn}
          </div>
        </div>
      </div>

      {/* Main cards */}
      <div className="mt-[46px] grid grid-cols-2 gap-[28px]">
        <MainZoneCard zone={snapshot.mainA} />
        <MainZoneCard zone={snapshot.mainB} />
      </div>

      {/* Other facilities */}
      <SectionHeading
        titleId="Fasilitas Lainnya"
        titleEn="Other Facilities"
        className="mt-[70px]"
      />
      <div className={cn("mt-[30px] grid gap-[24px]", facilityCols)}>
        {snapshot.facilities.map((zone, i) => (
          <FacilityCard key={`${zone.kind}-${i}`} zone={zone} />
        ))}
      </div>

      {/* Nearest restrooms */}
      <SectionHeading
        titleId="Toilet Terdekat"
        titleEn="Nearest Restroom"
        className="mt-[70px]"
      />
      <div className="mt-[30px] flex flex-col gap-[24px]">
        {snapshot.nearestLeft && (
          <NearestCard direction="left" data={snapshot.nearestLeft} />
        )}
        {snapshot.nearestRight && (
          <NearestCard direction="right" data={snapshot.nearestRight} />
        )}
      </div>

      {/* Footer code */}
      <div className="mt-auto flex items-center justify-end">
        <span className="text-[26px] font-semibold text-white/75">
          {snapshot.code}
        </span>
      </div>

      <StatusDot mode={connection} />
    </div>
  );
}
