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

/* Landscape composition for 16:9 viewports (1920×1080 design canvas):
 * header full-width on top, main cards stacked left, facilities + nearest
 * stacked right. Same data, same visual language as the portrait TV view. */

function labelsFor(available: number) {
  const depleted = available === 0;
  return {
    depleted,
    id: depleted ? "Tidak Tersedia" : "Tersedia",
    en: depleted ? "Unavailable" : "Available",
  };
}

function StatusDot({ mode }: { mode: ConnectionMode }) {
  const color =
    mode === "live" ? "#4ade80" : mode === "fallback" ? "var(--c-amber)" : "#f87171";
  return (
    <div
      className="absolute bottom-[18px] left-[56px] flex items-center gap-[8px]"
      aria-hidden
    >
      <span
        className="h-[10px] w-[10px] rounded-full"
        style={{ background: color, boxShadow: `0 0 8px ${color}` }}
      />
    </div>
  );
}

function MainCardL({ zone }: { zone: ZoneState }) {
  const { depleted, id, en } = labelsFor(zone.available);
  const degraded = depleted || zone.status !== "ok";
  const hasUrinal = zone.urinalTotal !== undefined && zone.urinalTotal > 0;

  return (
    <div className="glass flex min-h-0 flex-1 flex-col p-[26px]">
      <div className="flex flex-1 items-center gap-[22px]">
        <ZoneIcon
          kind={zone.kind}
          className={cn(
            "shrink-0",
            zone.kind === "ACCESSIBLE"
              ? "h-[196px] w-[196px]"
              : "h-[216px] w-[176px]",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[27px] font-bold leading-[1.12]">
            {zone.nameId}
          </div>
          <div className="truncate text-[22px] font-normal italic leading-[1.18] text-white/90">
            {zone.nameEn}
          </div>
          <div className="mt-[4px] flex items-center gap-[18px]">
            <AnimatedNumber
              value={zone.available}
              className={cn(
                "text-[88px] font-extrabold leading-none",
                degraded && "text-amber",
              )}
            />
            <div className="leading-tight">
              <div
                className={cn(
                  "whitespace-nowrap text-[23px] font-bold",
                  depleted && "text-amber",
                )}
              >
                {id}
              </div>
              <div className="text-[19px] font-normal italic text-white/90">{en}</div>
            </div>
          </div>
        </div>
      </div>

      {hasUrinal && (
        <div className="mt-[8px] flex items-center gap-[10px] border-t-2 border-white/40 pt-[12px]">
          <UrinalIcon className="h-[42px] w-[32px] shrink-0" />
          <div className="leading-tight">
            <div className="text-[20px] font-semibold">Urinal</div>
            <div className="text-[16px] font-normal italic text-white/90">Urinals</div>
          </div>
          <div className="ml-auto flex items-center gap-[10px]">
            <AnimatedNumber
              key={zone.urinalAvailable}
              value={zone.urinalAvailable ?? 0}
              className="animate-pulse-in text-[36px] font-extrabold leading-none"
            />
            <div className="leading-tight">
              <div className="text-[14px] font-semibold">
                {(zone.urinalAvailable ?? 0) === 0 ? "Tidak Tersedia" : "Tersedia"}
              </div>
              <div className="text-[12px] font-normal italic text-white/90">
                {(zone.urinalAvailable ?? 0) === 0 ? "Unavailable" : "Available"}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FacilityCardL({ zone }: { zone: ZoneState }) {
  const { depleted, id, en } = labelsFor(zone.available);
  const degraded = depleted || zone.status !== "ok";

  return (
    <div className="glass-soft flex min-h-0 flex-1 flex-col p-[20px]">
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
      <div className="mt-auto flex items-end justify-between gap-[12px]">
        <div className="min-w-0">
          <div className="truncate text-[20px] font-bold leading-[1.15]">
            {zone.nameId}
          </div>
          <div className="truncate text-[16px] font-normal italic leading-[1.2] text-white/90">
            {zone.nameEn}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-[10px]">
          <AnimatedNumber
            value={zone.available}
            className={cn(
              "text-[30px] font-extrabold leading-none",
              degraded && "text-amber",
            )}
          />
          <div className="leading-tight">
            <div
              className={cn(
                "whitespace-nowrap text-[13px] font-bold",
                depleted && "text-amber",
              )}
            >
              {id}
            </div>
            <div className="text-[11px] font-normal italic text-white/90">{en}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NearestMetricL({
  icon,
  data,
}: {
  icon: React.ReactNode;
  data?: MiniZoneState;
}) {
  if (!data) return null;
  const depleted = data.available === 0;
  return (
    <div className="flex min-w-0 items-center gap-[8px]">
      {icon}
      <AnimatedNumber
        value={data.available}
        className={cn(
          "text-[24px] font-extrabold leading-none",
          depleted && "text-amber",
        )}
      />
      <div className="min-w-0 leading-tight">
        <div
          className={cn(
            "whitespace-nowrap text-[12px] font-semibold",
            depleted && "text-amber",
          )}
        >
          {depleted ? "Tidak Tersedia" : "Tersedia"}
        </div>
        <div className="whitespace-nowrap text-[11px] font-normal italic text-white/90">
          {depleted ? "Unavailable" : "Available"}
        </div>
      </div>
    </div>
  );
}

function NearestCardL({
  direction,
  data,
}: {
  direction: "left" | "right";
  data: DisplaySnapshot["nearestLeft"];
}) {
  if (!data) return null;
  return (
    <div className="glass-soft flex h-[202px] flex-col justify-center gap-[14px] px-[24px] py-[18px]">
      <div className="flex items-center gap-[14px]">
        {direction === "left" ? (
          <ArrowLeftIcon className="h-[44px] w-[80px] shrink-0" />
        ) : (
          <ArrowRightIcon className="h-[44px] w-[80px] shrink-0" />
        )}
        <div className="flex shrink-0 items-start gap-[8px]">
          <span className="text-[36px] font-extrabold leading-none">
            {data.walkMinutes}
          </span>
          <div className="flex flex-col pt-[2px]">
            <span className="text-[19px] font-bold leading-[1.05]">Menit</span>
            <span className="text-[13px] font-normal italic text-white/90">Mins</span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-[14px]">
        <NearestMetricL
          icon={<FemaleIcon className="h-[36px] w-[29px]" />}
          data={data.female}
        />
        <NearestMetricL
          icon={<MaleIcon className="h-[36px] w-[29px]" />}
          data={data.male}
        />
        <NearestMetricL
          icon={<WheelchairIcon className="h-[36px] w-[36px]" />}
          data={data.accessible}
        />
      </div>
    </div>
  );
}

export function DisplayViewLandscape({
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
    <div className="relative flex h-full flex-col px-[56px] pb-[40px] pt-[40px] text-white">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="whitespace-pre-line text-[42px] font-extrabold leading-[1.12] tracking-[0.01em]">
            {header.titleId}
          </h1>
          <p className="mt-[2px] text-[22px] font-normal italic text-white/90">
            {header.titleEn}
          </p>
        </div>
        <div className="pt-[2px] text-right leading-tight">
          <div className="text-[26px] font-bold">{header.airportTitle}</div>
          <div className="text-[26px] font-medium">{header.airportSubtitle}</div>
          {header.airportTagline && (
            <div className="mt-[2px] text-[11px] font-medium text-white/75">
              {header.airportTagline}
            </div>
          )}
        </div>
      </div>

      {/* Location row */}
      <div className="mt-[14px] flex items-center gap-[26px]">
        <div className="flex items-baseline gap-[12px]">
          <span className="text-[26px] font-bold">{header.terminalId}</span>
          <span className="text-[21px] font-normal italic text-white/90">
            {header.terminalEn}
          </span>
        </div>
        <div className="h-[52px] w-[2px] rounded-full bg-white/90" />
        <div className="flex items-baseline gap-[12px]">
          <span className="text-[26px] font-bold">{header.floorId}</span>
          <span className="text-[21px] font-normal italic text-white/90">
            {header.floorEn}
          </span>
        </div>
      </div>

      {/* Body: mains left, facilities + nearest right */}
      <div className="mt-[18px] flex min-h-0 flex-1 gap-[20px]">
        <div className="flex w-[770px] shrink-0 flex-col gap-[20px]">
          <MainCardL zone={snapshot.mainA} />
          <MainCardL zone={snapshot.mainB} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[16px]">
          <div className={cn("flex min-h-0 flex-1 flex-col gap-[16px]", facilityCols)}>
            {snapshot.facilities.map((zone, i) => (
              <FacilityCardL key={`${zone.kind}-${i}`} zone={zone} />
            ))}
          </div>
          <div className="flex shrink-0 flex-col gap-[16px]">
            {snapshot.nearestLeft && (
              <NearestCardL direction="left" data={snapshot.nearestLeft} />
            )}
            {snapshot.nearestRight && (
              <NearestCardL direction="right" data={snapshot.nearestRight} />
            )}
          </div>
        </div>
      </div>

      {/* Footer code */}
      <div className="pointer-events-none absolute bottom-[16px] right-[56px]">
        <span className="text-[20px] font-semibold text-white/75">
          {snapshot.code}
        </span>
      </div>

      <StatusDot mode={connection} />
    </div>
  );
}
