import { notFound } from "next/navigation";
import { connection } from "next/server";
import { DisplayScreen } from "@/components/display/DisplayScreen";
import { findDisplayForPage } from "@/lib/site-config";

export const instant = false;

export default async function TvPage({
  params,
  searchParams,
}: PageProps<'/tv/[code]'>) {
  await connection();
  const { code } = await params;
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";

  // Config comes from the per-machine site.json (no database).
  if (!findDisplayForPage(code, token).ok) notFound();

  return (
    <DisplayScreen
      code={code}
      mqttUsername={process.env.MQTT_TV_USERNAME ?? "tv"}
      mqttPassword={process.env.MQTT_TV_PASSWORD ?? ""}
      mqttWsUrl={process.env.NEXT_PUBLIC_MQTT_WS_URL || null}
    />
  );
}
