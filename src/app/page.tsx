import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default async function Home() {
  // Always request-time: reflects current DB contents.
  await connection();
  let displays: Array<{ code: string; terminalId: string; floorId: string }> = [];
  let dbError = false;
  try {
    displays = await prisma.display.findMany({
      select: { code: true, terminalId: true, floorId: true },
      orderBy: { code: "asc" },
    });
  } catch {
    dbError = true;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-8 py-16">
      <div>
        <h1 className="text-3xl font-extrabold">Angkasapura Display</h1>
        <p className="mt-2 text-white/70">
          Smart toilet telemetry signage. Kiosk screens live under{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5">/tv/&lt;code&gt;?token=…</code>
        </p>
      </div>

      <section className="rounded-xl border border-white/15 bg-white/5 p-6">
        <h2 className="text-lg font-bold">Configured displays</h2>
        {dbError ? (
          <p className="mt-3 text-white/60">
            Database not reachable. Start it with{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5">docker compose up -d postgres emqx</code>{" "}
            then run <code className="rounded bg-white/10 px-1.5 py-0.5">bun run db:migrate</code>.
          </p>
        ) : displays.length === 0 ? (
          <p className="mt-3 text-white/60">
            No displays yet. Seed with{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5">bun run db:seed</code>.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {displays.map((d) => (
              <li key={d.code} className="flex items-center gap-3">
                <span className="rounded bg-white/10 px-2 py-1 font-mono text-sm">
                  {d.code}
                </span>
                <span className="text-white/80">
                  {d.terminalId} · {d.floorId}
                </span>
                <a
                  className="ml-auto text-sky-300 underline-offset-4 hover:underline"
                  href={`/preview`}
                >
                  preview
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
