import { notFound } from "next/navigation";
import { connection } from "next/server";
import { DisplayScreen } from "@/components/display/DisplayScreen";
import { prisma } from "@/lib/prisma";
import { buildDisplaySnapshot } from "@/usecases/snapshot";

export const instant = false;

export default async function TvPage({
  params,
  searchParams,
}: PageProps<'/tv/[code]'>) {
  // Kiosk pages are always request-time (token validation + live snapshot).
  await connection();
  const { code } = await params;
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";

  const display = await prisma.display.findUnique({
    where: { code },
    select: { token: true },
  });
  if (!display || display.token !== token) notFound();

  const snapshot = await buildDisplaySnapshot(prisma, code);
  if (!snapshot) notFound();

  return (
    <DisplayScreen
      code={code}
      token={token}
      initialSnapshot={snapshot}
      mqttUsername={process.env.MQTT_TV_USERNAME ?? "tv"}
      mqttPassword={process.env.MQTT_TV_PASSWORD ?? ""}
      mqttWsUrl={process.env.NEXT_PUBLIC_MQTT_WS_URL || null}
    />
  );
}
