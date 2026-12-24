import { DisplayStage } from "@/components/display/DisplayStage";
import { mockDisplaySnapshot } from "@/domain/mock";

/**
 * Dev-only visual fidelity loop page — renders the mock snapshot (no DB,
 * no MQTT) on the orientation-appropriate kiosk canvas. Compare screenshots
 * against docs/reference/signage-reference.png and iterate.
 */
export default function PreviewPage() {
  return <DisplayStage snapshot={mockDisplaySnapshot} connection="live" />;
}
