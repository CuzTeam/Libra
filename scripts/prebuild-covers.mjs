import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const VERSION_URL =
  "https://s-file-1.ykt.cbern.com.cn/zxx/ndrs/resources/tch_material/version/data_version.json";
const CONCURRENCY = 20;
const SIZES = { sm: 200, lg: 400 };
const QUALITY = 70;
const OUT_DIR = path.resolve("public/covers");

function md5(str) {
  return createHash("md5").update(str).digest("hex");
}

async function fetchCatalog() {
  console.log("Fetching catalog version...");
  const version = await fetch(VERSION_URL).then((r) => r.json());
  const urls = version.urls.split(",");
  console.log(`Fetching ${urls.length} catalog files...`);
  const all = await Promise.all(
    urls.map((url) => fetch(url).then((r) => r.json()))
  );
  return all.flat();
}

async function downloadAndCompress(coverUrl, manifest) {
  const hash = md5(coverUrl);
  if (manifest[hash]) return;
  try {
    const resp = await fetch(coverUrl, {
      headers: { Referer: "https://basic.smartedu.cn/" },
    });
    if (!resp.ok) return;
    const buffer = Buffer.from(await resp.arrayBuffer());
    for (const [size, width] of Object.entries(SIZES)) {
      const outPath = path.join(OUT_DIR, size, `${hash}.webp`);
      const compressed = await sharp(buffer)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toBuffer();
      await writeFile(outPath, compressed);
    }
    manifest[hash] = true;
  } catch {}
}

async function processInBatches(items, fn, concurrency) {
  let i = 0;
  const total = items.length;
  async function next() {
    while (i < total) {
      const idx = i++;
      await fn(items[idx], idx, total);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => next()));
}

async function main() {
  const startTime = Date.now();
  for (const size of Object.keys(SIZES)) {
    await mkdir(path.join(OUT_DIR, size), { recursive: true });
  }

  const catalog = await fetchCatalog();
  const coverUrls = [
    ...new Set(
      catalog
        .map((item) => {
          const cp = item.custom_properties || {};
          const thumbs = cp.thumbnails || [];
          return thumbs[0] || "";
        })
        .filter(Boolean)
    ),
  ];

  console.log(`Found ${coverUrls.length} unique covers to process`);

  const manifestPath = path.join(OUT_DIR, "manifest.json");
  let manifest = {};
  if (existsSync(manifestPath)) {
    manifest = JSON.parse(await import("node:fs").then((fs) => fs.readFileSync(manifestPath, "utf-8")));
  }

  let done = 0;
  await processInBatches(
    coverUrls,
    async (url) => {
      await downloadAndCompress(url, manifest);
      done++;
      if (done % 50 === 0) console.log(`  ${done}/${coverUrls.length}`);
    },
    CONCURRENCY
  );

  await writeFile(manifestPath, JSON.stringify(manifest));
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`Done! ${Object.keys(manifest).length} covers in ${elapsed}s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
