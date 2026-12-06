import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";

const APP_ID = "e5649925-441d-4a53-b525-51a2f1c4e0a8";
const CONFUSE = "\xa3\xac\xa1\xa3fdjf,jkgfkl";

export const dynamic = "force-dynamic";
export const preferredRegion = "hkg1";

function deviceId(): string {
  const uid = crypto.randomUUID();
  const r = `Win10/Chrome147/${uid}`;
  const md5Hex = crypto.createHash("md5").update(Buffer.from(r + CONFUSE, "latin1")).digest("hex");
  return `${Buffer.from(md5Hex).toString("base64")[2]}w${r}`;
}

async function probe(label: string, url: string, init?: RequestInit) {
  const t0 = Date.now();
  try {
    const resp = await fetch(url, init);
    const body = await resp.text();
    return { label, status: resp.status, ms: Date.now() - t0, body: body.slice(0, 300) };
  } catch (e: unknown) {
    const err = e as { name?: string; message?: string; cause?: unknown };
    return {
      label,
      ms: Date.now() - t0,
      error: `${err.name}: ${err.message}`,
      cause: err.cause ? String(err.cause) : null,
    };
  }
}

async function run() {
  const results = [];
  results.push(
    await probe("uc-session", "https://uc-gateway.ykt.eduyun.cn/v1.1/sessions", {
      method: "POST",
      headers: {
        Origin: "https://auth.smartedu.cn",
        "SDP-APP-ID": APP_ID,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ device_id: deviceId() }),
    })
  );
  results.push(
    await probe("s-file", "https://s-file-1.ykt.cbern.com.cn/zxx/ndrs/resources/tch_material/version/data_version.json")
  );
  results.push(await probe("baidu", "https://www.baidu.com"));
  return NextResponse.json({
    region: process.env.VERCEL_REGION ?? null, preferred: "hkg1",
    results,
  });
}

export async function GET(_req: NextRequest) {
  return run();
}
