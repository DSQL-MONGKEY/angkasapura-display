import { KioskStage } from "@/components/display/KioskStage";
import { BoardContent } from "@/components/display/DisplayView";
import { mockDisplaySnapshot } from "@/domain/mock";

/** Dev-only fidelity loop — the reference board with mock reference numbers,
 * inside the full kiosk atmosphere. */
export const instant = false;

export default function PreviewPage() {
  return (
    <KioskStage width={720} height={1280}>
      <BoardContent
        snapshot={mockDisplaySnapshot}
        connection="live"
        className="board"
      />
    </KioskStage>
  );
}
