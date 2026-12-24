"use client";

import { DisplayView } from "@/components/display/DisplayView";
import { KioskStage } from "@/components/display/KioskStage";
import type { DisplaySnapshot } from "@/domain/snapshot";
import { useDisplaySnapshot } from "@/hooks/useDisplaySnapshot";

export function DisplayScreen({
  code,
  token,
  initialSnapshot,
  mqttUsername,
  mqttPassword,
  mqttWsUrl,
}: {
  code: string;
  token: string;
  initialSnapshot: DisplaySnapshot;
  mqttUsername: string;
  mqttPassword: string;
  mqttWsUrl: string | null;
}) {
  const { snapshot, connection } = useDisplaySnapshot({
    code,
    token,
    initialSnapshot,
    mqttUsername,
    mqttPassword,
    mqttWsUrl,
  });

  return (
    <KioskStage>
      <DisplayView snapshot={snapshot} connection={connection} />
    </KioskStage>
  );
}
