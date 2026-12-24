import { DisplayView } from "@/components/display/DisplayView";
import { KioskStage } from "@/components/display/KioskStage";
import { mockDisplaySnapshot } from "@/domain/mock";

/**
 * Dev-only visual fidelity loop page — renders the mock snapshot (no DB,
 * no MQTT) at the exact 1080×1920 kiosk canvas. Compare screenshots
 * against docs/reference/signage-reference.png and iterate.
 */
export default function PreviewPage() {
  return (
    <KioskStage>
      <DisplayView snapshot={mockDisplaySnapshot} connection="live" />
    </KioskStage>
  );
}
