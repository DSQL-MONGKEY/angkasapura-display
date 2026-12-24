import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function GET() {
  // Runtime: health must reflect the live DB on every request.
  await headers();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true, db: "up", time: new Date().toISOString() });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        db: "down",
        error: err instanceof Error ? err.message : "unknown",
      },
      { status: 500 },
    );
  }
}
