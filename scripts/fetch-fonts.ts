/**
 * Downloads Poppins woff2 (latin subset) from Google Fonts into src/fonts so
 * the kiosk app is fully self-hosted and offline-capable. Run: bun run fonts
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const CSS_URL =
  "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500;1,600&display=swap";
const OUT_DIR = path.resolve("src/fonts");

type Face = { style: "normal" | "italic"; weight: string; url: string };

async function main() {
  const res = await fetch(CSS_URL, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`CSS fetch failed: ${res.status}`);
  const css = await res.text();

  const faces: Face[] = [];
  const blockRe =
    /\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/g;
  for (const [, subset, body] of css.matchAll(blockRe)) {
    if (subset !== "latin") continue;
    const style = /font-style:\s*(\w+)/.exec(body)?.[1] ?? "normal";
    const weight = /font-weight:\s*(\d+)/.exec(body)?.[1] ?? "400";
    const url = /src:\s*url\((https:[^)]+\.woff2)\)/.exec(body)?.[1];
    if (!url) continue;
    faces.push({
      style: style === "italic" ? "italic" : "normal",
      weight,
      url,
    });
  }
  if (faces.length === 0) throw new Error("no latin faces found in CSS");

  await mkdir(OUT_DIR, { recursive: true });
  for (const face of faces) {
    const fname = `poppins-${face.style === "italic" ? "italic-" : ""}${face.weight}.woff2`;
    const fontRes = await fetch(face.url, { headers: { "user-agent": UA } });
    if (!fontRes.ok) throw new Error(`font fetch failed: ${face.url}`);
    const buf = Buffer.from(await fontRes.arrayBuffer());
    await writeFile(path.join(OUT_DIR, fname), buf);
    console.log(`saved ${fname} (${buf.length} bytes)`);
  }
  console.log(`done: ${faces.length} files`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
