import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url || !url.startsWith("https://")) {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  const resp = await fetch(url, {
    headers: { Referer: "https://basic.smartedu.cn/" },
  });

  if (!resp.ok) {
    return new NextResponse(null, { status: resp.status });
  }

  return new NextResponse(resp.body, {
    headers: {
      "Content-Type": resp.headers.get("Content-Type") || "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
