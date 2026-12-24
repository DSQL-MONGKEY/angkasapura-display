import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildDisplaySnapshot } from "@/usecases/snapshot";

/**
 * REST fallback for the kiosk: used by React Query polling when the MQTT
 * WebSocket connection is down. Token-authenticated like the kiosk URL.
 * Reads searchParams → always request-time under Cache Components.
 */
export async function GET(
  req: NextRequest,
  ctx: RouteContext<'/api/display/[code]'>,
) {
  const { code } = await ctx.params;
  const token = req.nextUrl.searchParams.get("token") ?? "";

  const display = await prisma.display.findUnique({
    where: { code },
    select: { token: true },
  });
  if (!display) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  if (display.token !== token) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const snapshot = await buildDisplaySnapshot(prisma, code);
  if (!snapshot) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json(snapshot, { headers: { "cache-control": "no-store" } });
}
