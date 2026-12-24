"use client";

import {
  FacilityCard,
  MainZoneCard,
  NearestCard,
  StatusDot,
} from "@/components/display/DisplayView";
import type { DisplaySnapshot } from "@/domain/snapshot";
import type { ConnectionMode } from "@/hooks/useDisplaySnapshot";
import { cn } from "@/lib/cn";

/**
 * Landscape composition (1920×1080) — same design language as the portrait
 * board (PNG pictograms, glass cards, Inter, counts/labels), sized via the
 * scoped `.view-landscape` overrides in globals.css.
 */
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
    <div className="view-landscape relative flex h-full flex-col text-white">
      <header className="header">
        <div className="title">
          <h1>
            <span className="whitespace-pre-line">{header.titleId}</span>
          </h1>
          <p className="subtitle">{header.titleEn}</p>
        </div>
        <div className="brand">
          <div className="brand-name">
            {header.airportTitle}
            <br />
            {header.airportSubtitle}
          </div>
          {header.airportTagline && (
            <div className="brand-sub">{header.airportTagline}</div>
          )}
        </div>
      </header>

      <div className="terminal-row mt-[30px]">
        <div className="terminal-block">
          <div className="terminal-id">{header.terminalId}</div>
          <div className="terminal-en">{header.terminalEn}</div>
        </div>
        <div className="terminal-sep" />
        <div className="terminal-block">
          <div className="terminal-id">{header.floorId}</div>
          <div className="terminal-en">{header.floorEn}</div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-[36px] pt-[44px]">
        <div className="flex w-[45%] shrink-0 flex-col gap-[28px]">
          <MainZoneCard zone={snapshot.mainA} />
          <MainZoneCard zone={snapshot.mainB} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className={cn("grid gap-[26px]", facilityCols)}>
            {snapshot.facilities.map((zone, i) => (
              <FacilityCard key={`${zone.kind}-${i}`} zone={zone} />
            ))}
          </div>
          <div className="mt-auto flex flex-col gap-[24px]">
            {snapshot.nearestLeft && (
              <NearestCard direction="left" data={snapshot.nearestLeft} />
            )}
            {snapshot.nearestRight && (
              <NearestCard direction="right" data={snapshot.nearestRight} />
            )}
          </div>
        </div>
      </div>

      <footer className="footer landscape-footer">{snapshot.code}</footer>
      <StatusDot mode={connection} />
    </div>
  );
}
