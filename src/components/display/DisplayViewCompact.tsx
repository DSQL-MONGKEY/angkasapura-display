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

/* Compact composition for small portrait viewports (phones, 540×1200 design
 * canvas). Icons are proportionally larger than the TV portrait canvas so
 * pictograms stay readable when everything scales down; text hierarchy is
 * condensed. All content still fits a single viewport. */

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
      className="absolute bottom-[16px] left-[24px] flex items-center gap-[6px]"
      aria-hidden
    >
      <span
        className="h-[8px] w-[8px] rounded-full"
        style={{ background: color, boxShadow: `0 0 6px ${color}` }}
      />
    </div>
  );
}

function SectionHeadingC({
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
      <h2 className="text-[18px] font-extrabold leading-[1.15]">{titleId}</h2>
      <p className="text-[14px] font-normal italic leading-[1.15] text-white/90">
        {titleEn}
      </p>
    </div>
  );
}

function MainCardC({ zone }: { zone: ZoneState }) {
  const { depleted, id, en } = labelsFor(zone.available);
  const degraded = depleted || zone.status !== "ok";
  const hasUrinal = zone.urinalTotal !== undefined && zone.urinalTotal > 0;

  return (
    <div className="glass flex min-h-0 flex-1 flex-col p-[18px]">
      <div className="flex min-w-0 flex-1 items-center gap-[14px]">
        <ZoneIcon
          kind={zone.kind}
          className={cn(
            "shrink-0",
            zone.kind === "ACCESSIBLE"
              ? "h-[88px] w-[88px]"
              : "h-[96px] w-[78px]",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[18px] font-bold leading-[1.15]">
            {zone.nameId}
          </div>
          <div className="truncate text-[15px] font-normal italic leading-[1.2] text-white/90">
            {zone.nameEn}
          </div>
          <div className="mt-[2px] flex items-center gap-[10px]">
            <AnimatedNumber
              value={zone.available}
              className={cn(
                "text-[52px] font-extrabold leading-none",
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

      {hasUrinal && (
        <div className="mt-[6px] flex items-center gap-[8px] border-t border-white/40 pt-[8px]">
          <UrinalIcon className="h-[22px] w-[17px] shrink-0" />
          <div className="leading-tight">
            <div className="text-[12px] font-semibold">Urinal</div>
            <div className="text-[10px] font-normal italic text-white/90">Urinals</div>
          </div>
          <div className="ml-auto flex items-center gap-[8px]">
            <AnimatedNumber
              key={zone.urinalAvailable}
              value={zone.urinalAvailable ?? 0}
              className="animate-pulse-in text-[22px] font-extrabold leading-none"
            />
            <div className="leading-tight">
              <div className="text-[9px] font-semibold">
                {(zone.urinalAvailable ?? 0) === 0 ? "Tidak Tersedia" : "Tersedia"}
              </div>
              <div className="text-[8px] font-normal italic text-white/90">
                {(zone.urinalAvailable ?? 0) === 0 ? "Unavailable" : "Available"}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FacilityCardC({ zone }: { zone: ZoneState }) {
  const { depleted, id, en } = labelsFor(zone.available);
  const degraded = depleted || zone.status !== "ok";

  return (
    <div className="glass-soft flex flex-col p-[14px]">
      <ZoneIcon
        kind={zone.kind}
        className={cn(
          zone.kind === "ACCESSIBLE"
            ? "h-[52px] w-[52px]"
            : zone.kind === "FAMILY"
              ? "h-[48px] w-[48px]"
              : "h-[44px] w-[44px]",
        )}
      />
      <div className="mt-auto">
        <div className="truncate text-[14px] font-bold leading-[1.15]">
          {zone.nameId}
        </div>
        <div className="truncate text-[12px] font-normal italic leading-[1.2] text-white/90">
          {zone.nameEn}
        </div>
        <div className="mt-[6px] flex items-center justify-end gap-[8px]">
          <AnimatedNumber
            value={zone.available}
            className={cn(
              "text-[26px] font-extrabold leading-none",
              degraded && "text-amber",
            )}
          />
          <div className="leading-tight">
            <div
              className={cn(
                "whitespace-nowrap text-[9px] font-bold",
                depleted && "text-amber",
              )}
            >
              {id}
            </div>
            <div className="text-[8px] font-normal italic text-white/90">{en}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NearestMetricC({
  icon,
  data,
}: {
  icon: React.ReactNode;
  data?: MiniZoneState;
}) {
  if (!data) return null;
  const depleted = data.available === 0;
  return (
    <div className="flex min-w-0 items-center gap-[6px]">
      {icon}
      <AnimatedNumber
        value={data.available}
        className={cn(
          "text-[20px] font-extrabold leading-none",
          depleted && "text-amber",
        )}
      />
      <div className="min-w-0 leading-tight">
        <div
          className={cn(
            "whitespace-nowrap text-[10px] font-semibold",
            depleted && "text-amber",
          )}
        >
          {depleted ? "Tidak Tersedia" : "Tersedia"}
        </div>
        <div className="whitespace-nowrap text-[9px] font-normal italic text-white/90">
          {depleted ? "Unavailable" : "Available"}
        </div>
      </div>
    </div>
  );
}

function NearestCardC({
  direction,
  data,
}: {
  direction: "left" | "right";
  data: DisplaySnapshot["nearestLeft"];
}) {
  if (!data) return null;
  return (
    <div className="glass-soft flex h-[104px] flex-col justify-center gap-[8px] px-[16px] py-[12px]">
      <div className="flex items-center gap-[10px]">
        {direction === "left" ? (
          <ArrowLeftIcon className="h-[26px] w-[46px] shrink-0" />
        ) : (
          <ArrowRightIcon className="h-[26px] w-[46px] shrink-0" />
        )}
        <div className="flex shrink-0 items-start gap-[6px]">
          <span className="text-[26px] font-extrabold leading-none">
            {data.walkMinutes}
          </span>
          <div className="flex flex-col pt-[1px]">
            <span className="text-[14px] font-bold leading-[1.05]">Menit</span>
            <span className="text-[10px] font-normal italic text-white/90">Mins</span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-[10px]">
        <NearestMetricC
          icon={<FemaleIcon className="h-[22px] w-[18px]" />}
          data={data.female}
        />
        <NearestMetricC
          icon={<MaleIcon className="h-[22px] w-[18px]" />}
          data={data.male}
        />
        <NearestMetricC
          icon={<WheelchairIcon className="h-[22px] w-[22px]" />}
          data={data.accessible}
        />
      </div>
    </div>
  );
}

export function DisplayViewCompact({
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
    <div className="relative flex h-full flex-col px-[24px] pb-[20px] pt-[24px] text-white">
      {/* Header */}
      <div className="flex items-start justify-between gap-[12px]">
        <div className="min-w-0">
          <h1 className="whitespace-pre-line text-[24px] font-extrabold leading-[1.14] tracking-[0.01em]">
            {header.titleId}
          </h1>
          <p className="text-[13px] font-normal italic text-white/90">
            {header.titleEn}
          </p>
        </div>
        <div className="shrink-0 pt-[2px] text-right leading-tight">
          <div className="text-[15px] font-bold">{header.airportTitle}</div>
          <div className="text-[15px] font-medium">{header.airportSubtitle}</div>
          {header.airportTagline && (
            <div className="mt-[2px] text-[8px] font-medium text-white/75">
              {header.airportTagline}
            </div>
          )}
        </div>
      </div>

      {/* Location */}
      <div className="mt-[12px] flex items-center gap-[14px]">
        <div>
          <div className="text-[17px] font-bold leading-[1.2]">{header.terminalId}</div>
          <div className="text-[14px] font-normal italic leading-[1.2] text-white/90">
            {header.terminalEn}
          </div>
        </div>
        <div className="h-[44px] w-[2px] rounded-full bg-white/90" />
        <div>
          <div className="text-[17px] font-bold leading-[1.2]">{header.floorId}</div>
          <div className="text-[14px] font-normal italic leading-[1.2] text-white/90">
            {header.floorEn}
          </div>
        </div>
      </div>

      {/* Main cards */}
      <div className="mt-[14px] flex min-h-0 flex-[3] flex-col gap-[12px]">
        <MainCardC zone={snapshot.mainA} />
        <MainCardC zone={snapshot.mainB} />
      </div>

      {/* Other facilities */}
      <SectionHeadingC
        titleId="Fasilitas Lainnya"
        titleEn="Other Facilities"
        className="mt-[18px] shrink-0"
      />
      <div
        className={cn(
          "mt-[10px] grid h-[190px] shrink-0 gap-[10px]",
          facilityCols,
        )}
      >
        {snapshot.facilities.map((zone, i) => (
          <FacilityCardC key={`${zone.kind}-${i}`} zone={zone} />
        ))}
      </div>

      {/* Nearest restrooms */}
      <SectionHeadingC
        titleId="Toilet Terdekat"
        titleEn="Nearest Restroom"
        className="mt-[18px] shrink-0"
      />
      <div className="mt-[10px] flex shrink-0 flex-col gap-[12px]">
        {snapshot.nearestLeft && (
          <NearestCardC direction="left" data={snapshot.nearestLeft} />
        )}
        {snapshot.nearestRight && (
          <NearestCardC direction="right" data={snapshot.nearestRight} />
        )}
      </div>

      {/* Footer code */}
      <div className="mt-auto flex shrink-0 items-center justify-end pt-[10px]">
        <span className="text-[13px] font-semibold text-white/75">
          {snapshot.code}
        </span>
      </div>

      <StatusDot mode={connection} />
    </div>
  );
}
