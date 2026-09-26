import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { logError, logWarn } from "@/lib/log";

const SCOPE = "cover";

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url || !url.startsWith("https://")) {
    logWarn(SCOPE, "invalid url");
    return NextResponse.json({ error: "无效的图片地址" }, { status: 400 });
  }

  const w = parseInt(req.nextUrl.searchParams.get("w") || "300");
  const q = parseInt(req.nextUrl.searchParams.get("q") || "75");

  try {
    const resp = await fetch(url, {
      headers: { Referer: "https://basic.smartedu.cn/" },
    });

    if (!resp.ok) {
      logWarn(SCOPE, "upstream rejected", resp.status);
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
  } catch (e: unknown) {
    logError(SCOPE, "cover processing failed", e);
    return NextResponse.json({ error: "图片处理失败" }, { status: 502 });
  }
}
