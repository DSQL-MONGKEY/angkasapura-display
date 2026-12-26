"use client";

import { AnimatedNumber } from "@/components/display/AnimatedNumber";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  FamilyIcon,
  FemaleIcon,
  MaleIcon,
  NurseryIcon,
  StatManIcon,
  StatWheelchairIcon,
  StatWomanIcon,
  UrinalIcon,
  WheelchairIcon,
} from "@/components/display/icons";
import type {
  DisplaySnapshot,
  MiniZoneState,
  ZoneNotice,
  ZoneState,
} from "@/domain/snapshot";
import { NOTICE_LABELS } from "@/domain/snapshot";
import type { ConnectionMode } from "@/hooks/useDisplaySnapshot";
import { cn } from "@/lib/cn";

/* Board content ported 1:1 from the toilet-board reference. Shared by the
 * portrait TV board (720×1280), the compact portrait canvas and — via the
 * scoped `.view-landscape` size overrides — the landscape composition. */

export function Label({ id, en }: { id: string; en: string }) {
  return (
    <div className="label">
      <div className="label-id">{id}</div>
      <div className="label-en">{en}</div>
    </div>
  );
}

export function Count({
  value,
  small,
  pulseKey,
}: {
  value: number;
  small?: boolean;
  pulseKey?: string | number;
}) {
  return (
    <AnimatedNumber
      key={pulseKey}
      value={value}
      className={cn(
        "count",
        small && "count-small",
        value === 0 && "count-zero",
        "animate-pulse-in",
      )}
    />
  );
}

export function Tersedia({ value }: { value: number }) {
  return value === 0 ? (
    <div className="tersedia tersedia-no">
      <div className="tersedia-id">Tidak Tersedia</div>
      <div className="tersedia-en">Unavailable</div>
    </div>
  ) : (
    <div className="tersedia">
      <div className="tersedia-id">Tersedia</div>
      <div className="tersedia-en">Available</div>
    </div>
  );
}

function ZonePict({ kind, cls }: { kind: ZoneState["kind"]; cls: string }) {
  switch (kind) {
    case "MALE":
      return <MaleIcon className={cls} />;
    case "FEMALE":
      return <FemaleIcon className={cls} />;
    case "ACCESSIBLE":
      return <WheelchairIcon className={cls} />;
    case "FAMILY":
      return <FamilyIcon className={cls} />;
    case "NURSERY":
      return <NurseryIcon className={cls} />;
  }
}

function NoticeOverlay({ notice }: { notice: ZoneNotice }) {
  return (
    <div
      className={`zone-notice zone-notice-${notice.status.toLowerCase()}`}
      role="status"
    >
      <div className="zone-notice-badge">{NOTICE_LABELS[notice.status]}</div>
      <div className="zone-notice-msg">{notice.message}</div>
    </div>
  );
}

export function MainZoneCard({ zone }: { zone: ZoneState }) {
  const hasUrinal = zone.urinalTotal !== undefined && zone.urinalTotal > 0;
  return (
    <div className="card card-glass main-card relative">
      {zone.notice && <NoticeOverlay notice={zone.notice} />}
      <ZonePict kind={zone.kind} cls="pict big" />
      <div className="main-info">
        <Label id={zone.nameId} en={zone.nameEn} />
        <div className="main-count">
          <Count value={zone.available} pulseKey={zone.available} />
          <Tersedia value={zone.available} />
        </div>
        {hasUrinal && (
          <div className="urinal-row">
            <UrinalIcon className="pict urinal" />
            <div className="urinal-label">
              <div className="u-id">Urinal</div>
              <div className="u-en">Urinals</div>
            </div>
            <Count
              value={zone.urinalAvailable ?? 0}
              small
              pulseKey={zone.urinalAvailable}
            />
            <Tersedia value={zone.urinalAvailable ?? 0} />
          </div>
        )}
      </div>
    </div>
  );
}

export function FacilityCard({ zone }: { zone: ZoneState }) {
  return (
    <div className="card card-glass fac-card relative">
      {zone.notice && <NoticeOverlay notice={zone.notice} />}
      <ZonePict kind={zone.kind} cls="pict fac" />
      <Label id={zone.nameId} en={zone.nameEn} />
      <div className="fac-bottom">
        <Count value={zone.available} small pulseKey={zone.available} />
        <Tersedia value={zone.available} />
      </div>
    </div>
  );
}

export function NearestMetric({
  icon,
  data,
}: {
  icon: React.ReactNode;
  data?: MiniZoneState;
}) {
  if (!data) return null;
  return (
    <div className="near-stat">
      {icon}
      <div>
        <Count value={data.available} small pulseKey={data.available} />
        <Tersedia value={data.available} />
      </div>
    </div>
  );
}

export function NearestCard({
  direction,
  data,
}: {
  direction: "left" | "right";
  data: DisplaySnapshot["nearestLeft"];
}) {
  if (!data) return null;
  return (
    <div className="card card-glass near-card">
      <div className="near-left">
        {direction === "left" ? (
          <ArrowLeftIcon className="arrow" />
        ) : (
          <ArrowRightIcon className="arrow" />
        )}
        <div className="mins">
          <div className="mins-num">
            {data.walkMinutes} <span>Menit</span>
          </div>
          <div className="mins-en">Mins</div>
        </div>
      </div>
      <div className="near-sep" />
      <div className="near-stats">
        <NearestMetric
          icon={<StatWomanIcon className="pict stat" />}
          data={data.female}
        />
        <NearestMetric
          icon={<StatManIcon className="pict stat" />}
          data={data.male}
        />
        <NearestMetric
          icon={<StatWheelchairIcon className="pict stat" />}
          data={data.accessible}
        />
      </div>
    </div>
  );
}

export function StatusDot({ mode }: { mode: ConnectionMode }) {
  const color =
    mode === "live"
      ? "#4ade80"
      : mode === "offline"
        ? "var(--amber)"
        : "#f87171";
  return (
    <div
      className="absolute bottom-[10px] left-[4px] flex items-center gap-[6px]"
      aria-hidden
    >
      <span
        className="h-[9px] w-[9px] rounded-full"
        style={{ background: color, boxShadow: `0 0 8px ${color}` }}
      />
    </div>
  );
}

export function BoardContent({
  snapshot,
  connection,
  className,
}: {
  snapshot: DisplaySnapshot;
  connection: ConnectionMode;
  className?: string;
}) {
  const { header } = snapshot;
  const facilityCols =
    snapshot.facilities.length >= 3
      ? "grid-cols-3"
      : snapshot.facilities.length === 2
        ? "grid-cols-2"
        : "grid-cols-1";

  return (
    <div
      className={cn(
        "relative flex h-full flex-col justify-between text-white",
        className,
      )}
    >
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

      <div className="terminal-row">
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

      <section className="main-row">
        <MainZoneCard zone={snapshot.mainA} />
        <MainZoneCard zone={snapshot.mainB} />
      </section>

      <section className="other">
        <div className="section-title">
          <h2>Fasilitas Lainnya</h2>
          <p>Other Facilities</p>
        </div>
        <div className={cn("fac-row", facilityCols)}>
          {snapshot.facilities.map((zone, i) => (
            <FacilityCard key={`${zone.kind}-${i}`} zone={zone} />
          ))}
        </div>
      </section>

      <section className="nearest">
        <div className="section-title">
          <h2>Toilet Terdekat</h2>
          <p>Nearest Restroom</p>
        </div>
        {snapshot.nearestLeft && (
          <NearestCard direction="left" data={snapshot.nearestLeft} />
        )}
        {snapshot.nearestRight && (
          <NearestCard direction="right" data={snapshot.nearestRight} />
        )}
      </section>

      <footer className="footer">{snapshot.code}</footer>
      <StatusDot mode={connection} />
    </div>
  );
}

/** Portrait TV board — exact 720×1280 reference values. */
export function DisplayView({
  snapshot,
  connection,
}: {
  snapshot: DisplaySnapshot;
  connection: ConnectionMode;
}) {
  return (
    <BoardContent snapshot={snapshot} connection={connection} className="board" />
  );
}
