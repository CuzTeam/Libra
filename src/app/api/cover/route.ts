import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url || !url.startsWith("https://")) {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  const w = parseInt(req.nextUrl.searchParams.get("w") || "300");
  const q = parseInt(req.nextUrl.searchParams.get("q") || "75");

  const resp = await fetch(url, {
    headers: { Referer: "https://basic.smartedu.cn/" },
  });

  if (!resp.ok) {
    return new NextResponse(null, { status: resp.status });
  }

  const buffer = Buffer.from(await resp.arrayBuffer());
  const compressed = await sharp(buffer)
    .resize({ width: w, withoutEnlargement: true })
    .webp({ quality: q })
    .toBuffer();

  return new NextResponse(new Uint8Array(compressed), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
