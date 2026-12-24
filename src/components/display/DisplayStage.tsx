"use client";

import { KioskStage } from "@/components/display/KioskStage";
import { BoardContent } from "@/components/display/DisplayView";
import { DisplayViewLandscape } from "@/components/display/DisplayViewLandscape";
import type { DisplaySnapshot } from "@/domain/snapshot";
import type { ConnectionMode } from "@/hooks/useDisplaySnapshot";

/**
 * Renders the kiosk on a fixed design canvas chosen by viewport shape:
 * - portrait, width > 820px → 720×1280 board (the 55" TV, exact reference)
 * - portrait, small viewport → 540×1200 compact (same board, smaller scale)
 * - landscape → 1920×1080 (laptops) with the same design language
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
        <KioskStage width={720} height={1280}>
          <BoardContent
            snapshot={snapshot}
            connection={connection}
            className="board"
          />
        </KioskStage>
      </div>
      <div className="canvas-compact">
        <KioskStage width={540} height={1200}>
          <BoardContent
            snapshot={snapshot}
            connection={connection}
            className="view-compact"
          />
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
