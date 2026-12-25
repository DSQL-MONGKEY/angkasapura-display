import { connection } from "next/server";
import { listDisplays, siteConfigPath } from "@/lib/site-config";

export const instant = false;

export default async function Home() {
  await connection();
  const displays = listDisplays();

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-8 py-16">
      <div>
        <h1 className="text-3xl font-extrabold">Angkasapura Display</h1>
        <p className="mt-2 text-white/70">
          Smart toilet telemetry signage — realtime dari broker MQTT (retained
          state), tanpa database. Kiosk:{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5">/tv/&lt;code&gt;?token=…</code>
        </p>
      </div>

      <section className="rounded-xl border border-white/15 bg-white/5 p-6">
        <h2 className="text-lg font-bold">Configured displays</h2>
        <p className="mt-1 text-xs text-white/50">
          sumber: <code>{siteConfigPath()}</code>
        </p>
        {displays.length === 0 ? (
          <p className="mt-3 text-white/60">
            Site config tidak ditemukan/tidak valid. Salin{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5">config/site.example.json</code>{" "}
            ke <code className="rounded bg-white/10 px-1.5 py-0.5">config/site.json</code>{" "}
            lalu jalankan <code className="rounded bg-white/10 px-1.5 py-0.5">bun run config:check</code>.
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
