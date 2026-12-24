"use client";

import {
  BoardContent,
} from "@/components/display/DisplayView";
import type { DisplaySnapshot } from "@/domain/snapshot";
import type { ConnectionMode } from "@/hooks/useDisplaySnapshot";

/** Compact portrait canvas (phones) — same board, smaller type scale. */
export function DisplayViewCompact({
  snapshot,
  connection,
}: {
  snapshot: DisplaySnapshot;
  connection: ConnectionMode;
}) {
  return (
    <BoardContent
      snapshot={snapshot}
      connection={connection}
      className="view-compact"
    />
  );
}
