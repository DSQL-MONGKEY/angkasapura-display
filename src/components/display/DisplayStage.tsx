"use client";

import { KioskStage } from "@/components/display/KioskStage";
import { DisplayView } from "@/components/display/DisplayView";
import { DisplayViewLandscape } from "@/components/display/DisplayViewLandscape";
import { DisplayViewCompact } from "@/components/display/DisplayViewCompact";
import type { DisplaySnapshot } from "@/domain/snapshot";
import type { ConnectionMode } from "@/hooks/useDisplaySnapshot";

/**
 * Renders the kiosk on a fixed design canvas chosen by viewport shape:
 * - portrait, width > 820px → 1080×1920 (the 55" TV in Fully Kiosk) — the
 *   pixel-perfect reference replica, untouched by responsive adjustments
 * - portrait, small viewport → 540×1200 compact (phones): icons are
 *   proportionally larger so pictograms stay readable when scaled down
 * - landscape → 1920×1080 (laptops / landscape signage) with enlarged icons
 * Exactly one is visible at a time (CSS media queries); each always fits a
 * single viewport with no scrolling.
 */
export function DisplayStage({
  snapshot,
  connection,
}: {
  snapshot: DisplaySnapshot;
  connection: ConnectionMode;
}) {
  return (
    <>
      <div className="orientation-portrait">
        <KioskStage width={1080} height={1920}>
          <DisplayView snapshot={snapshot} connection={connection} />
        </KioskStage>
      </div>
      <div className="canvas-compact">
        <KioskStage width={540} height={1200}>
          <DisplayViewCompact snapshot={snapshot} connection={connection} />
        </KioskStage>
      </div>
      <div className="orientation-landscape">
        <KioskStage width={1920} height={1080}>
          <DisplayViewLandscape snapshot={snapshot} connection={connection} />
        </KioskStage>
      </div>
    </>
  );
}
