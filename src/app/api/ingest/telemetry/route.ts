import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { TelemetryPayloadSchema } from "@/domain/telemetry";
import { findDisplaysForZones, processTelemetry } from "@/usecases/telemetry";
import { getSnapshotPublisher } from "@/infra/mqtt/snapshot-publisher";

/**
 * HTTP ingest endpoint — alternative path for EMQX Rule Engine webhooks and
 * convenient for integration testing with curl. When INGEST_HTTP_TOKEN is
 * set, requests must carry header `x-ingest-token: <token>`.
 *
 * After applying telemetry the affected displays' retained MQTT snapshots
 * are republished (shared publisher), so HTTP ingest is realtime too.
 */
export async function POST(req: NextRequest) {
  const requiredToken = process.env.INGEST_HTTP_TOKEN;
  if (requiredToken) {
    const provided = req.headers.get("x-ingest-token");
    if (provided !== requiredToken) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = TelemetryPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_payload", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const result = await processTelemetry(prisma, parsed.data, new Date());
  const displayCodes = await findDisplaysForZones(prisma, result.affectedZoneIds);

  const url = process.env.MQTT_INGEST_URL;
  if (url && displayCodes.length > 0) {
    getSnapshotPublisher({
      prisma,
      url,
      username: process.env.MQTT_INGEST_USERNAME ?? "svc-ingest",
      password: process.env.MQTT_INGEST_PASSWORD ?? "",
    }).schedule(displayCodes);
  }

  return Response.json({ ok: true, ...result, displayCodes });
}
