import { NextRequest, NextResponse } from "next/server";
import { fetchTextbookDetail, generateNdAuth } from "@/lib/smartedu";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const accessToken = req.headers.get("x-access-token");
  const macKey = req.headers.get("x-mac-key");

  if (!accessToken || !macKey) {
    return NextResponse.json(
      { error: "Missing credentials in headers" },
      { status: 401 }
    );
  }

  const detail = await fetchTextbookDetail(id);
  if (!detail.pdf_url) {
    return NextResponse.json(
      { error: "No PDF available" },
      { status: 404 }
    );
  }

  const credential = { access_token: accessToken, mac_key: macKey };
  const auth = generateNdAuth(credential, "GET", detail.pdf_url);

  const pdfResp = await fetch(detail.pdf_url, {
    headers: {
      "x-nd-auth": auth,
      Referer: "https://basic.smartedu.cn/",
    },
  });

  if (!pdfResp.ok) {
    return NextResponse.json(
      { error: `PDF fetch failed: ${pdfResp.status}` },
      { status: pdfResp.status }
    );
  }

  return new NextResponse(pdfResp.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${id}.pdf"`,
    },
  });
}
