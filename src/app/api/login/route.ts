import { NextRequest, NextResponse } from "next/server";
import {
  createSession,
  getCaptchaImage,
  authenticate,
} from "@/lib/smartedu";
import { solveCaptcha } from "@/lib/solver";

export async function POST(req: NextRequest) {
  const { phone, password } = await req.json();
  if (!phone || !password) {
    return NextResponse.json(
      { error: "phone and password required" },
      { status: 400 }
    );
  }

  const { session_id, session_key } = await createSession();

  let lastError = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    const imgBuf = await getCaptchaImage(session_id);
    const code = await solveCaptcha(imgBuf);
    if (code.length !== 4 || !/^[a-zA-Z0-9]+$/.test(code)) continue;

    try {
      const credential = await authenticate(
        session_id,
        session_key,
        phone,
        password,
        code
      );
      return NextResponse.json(credential);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("INVALID_IDENTIFY_CODE")) {
        lastError = "captcha_error";
        continue;
      }
      return NextResponse.json({ error: msg }, { status: 401 });
    }
  }

  return NextResponse.json(
    { error: `Login failed: ${lastError || "captcha recognition failed"}` },
    { status: 401 }
  );
}
