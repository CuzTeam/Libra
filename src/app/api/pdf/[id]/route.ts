import { NextRequest, NextResponse } from "next/server";
import { fetchTextbookDetail, generateNdAuth } from "@/lib/smartedu";
import { logError, logInfo, logWarn } from "@/lib/log";

const SCOPE = "pdf";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const accessToken = req.headers.get("x-access-token");
  const macKey = req.headers.get("x-mac-key");

  if (!accessToken || !macKey) {
    logWarn(SCOPE, "missing credentials", id);
    return NextResponse.json(
      { error: "登录状态已失效，请重新登录" },
      { status: 401 }
    );
  }

  try {
    const detail = await fetchTextbookDetail(id);
    if (!detail.pdf_url) {
      logWarn(SCOPE, "no pdf url", id);
      return NextResponse.json(
        { error: "该教材暂无可下载的文件" },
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
      // 401/403 means the access token expired; the client clears auth state.
      logWarn(SCOPE, "upstream rejected", id, pdfResp.status);
      return NextResponse.json(
        { error: "教材文件获取失败，请稍后重试" },
        { status: pdfResp.status }
      );
    }

    logInfo(SCOPE, "streaming pdf", id);
    return new NextResponse(pdfResp.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${id}.pdf"`,
      },
    });
  } catch (e: unknown) {
    logError(SCOPE, "pdf fetch failed", id, e);
    return NextResponse.json(
      { error: "教材文件获取失败，请稍后重试" },
      { status: 502 }
    );
  }
}
