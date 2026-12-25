"use client";

import { DisplayStage } from "@/components/display/DisplayStage";
import { KioskStage } from "@/components/display/KioskStage";
import { useDisplaySnapshot } from "@/hooks/useDisplaySnapshot";

function WaitingScreen() {
  return (
    <div className="board flex h-full flex-col items-center justify-center gap-3 text-center text-white">
      <div className="text-[22px] font-bold">Menghubungkan ke broker…</div>
      <div className="text-[15px] italic text-white/70">
        Menunggu data terakhir dari EMQX
      </div>
    </div>
  );
}

export function DisplayScreen({
  code,
  mqttUsername,
  mqttPassword,
  mqttWsUrl,
}: {
  code: string;
  mqttUsername: string;
  mqttPassword: string;
  mqttWsUrl: string | null;
}) {
  const { snapshot, connection } = useDisplaySnapshot({
    code,
    mqttUsername,
    mqttPassword,
    mqttWsUrl,
  });

  if (!snapshot) {
    return (
      <KioskStage width={720} height={1280}>
        <WaitingScreen />
      </KioskStage>
    );
  }
  return <DisplayStage snapshot={snapshot} connection={connection} />;
}
