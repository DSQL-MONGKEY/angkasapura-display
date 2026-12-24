"use client";

import { DisplayStage } from "@/components/display/DisplayStage";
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

  return <DisplayStage snapshot={snapshot} connection={connection} />;
}
