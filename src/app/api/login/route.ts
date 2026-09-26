import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSession, getCaptchaImage, authenticate } from "@/lib/smartedu";
import { LOGIN_SESSION_COOKIE } from "@/lib/auth";

/**
 * Two-step login:
 *
 *  1. `POST { phone, password }` — creates a smartedu session and returns the
 *     captcha image for the user to read. The session is kept in an httpOnly
 *     cookie so the second step can reuse it server-side.
 *  2. `POST { phone, password, code }` — submits the captcha the user typed.
 *     On a wrong code a fresh captcha is returned so the user can retry
 *     without re-entering their credentials.
 */

const LOGIN_SESSION_MAX_AGE = 300; // seconds

interface LoginSession {
  session_id: string;
  session_key: string;
}

function detectImageMime(buf: Buffer): string {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf.length >= 6 && buf.subarray(0, 3).toString("ascii") === "GIF") return "image/gif";
  if (buf.length >= 12 && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return "image/png";
}

function toImageDataUrl(buf: Buffer): string {
  return `data:${detectImageMime(buf)};base64,${buf.toString("base64")}`;
}

async function createCaptchaSession(): Promise<{
  session: LoginSession;
  captcha: string;
}> {
  const { session_id, session_key } = await createSession();
  const image = await getCaptchaImage(session_id);
  return { session: { session_id, session_key }, captcha: toImageDataUrl(image) };
}

function isSecureRequest(req: NextRequest): boolean {
  return (
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https"
  );
}

async function setLoginSessionCookie(session: LoginSession, secure: boolean) {
  const store = await cookies();
  store.set(LOGIN_SESSION_COOKIE, JSON.stringify(session), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: LOGIN_SESSION_MAX_AGE,
  });
}

async function clearLoginSessionCookie() {
  const store = await cookies();
  store.delete(LOGIN_SESSION_COOKIE);
}

function readLoginSession(req: NextRequest): LoginSession | null {
  const raw = req.cookies.get(LOGIN_SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LoginSession>;
    if (!parsed.session_id || !parsed.session_key) return null;
    return { session_id: parsed.session_id, session_key: parsed.session_key };
  } catch {
    return null;
  }
}

async function captchaResponse(
  error: string | undefined,
  status: number,
  secure: boolean
): Promise<NextResponse> {
  const { session, captcha } = await createCaptchaSession();
  await setLoginSessionCookie(session, secure);
  return NextResponse.json(
    { ...(error ? { error } : {}), need_captcha: true, captcha },
    { status }
  );
}

export async function POST(req: NextRequest) {
  let body: { phone?: string; password?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }

  const phone = (body.phone || "").trim();
  const password = body.password || "";
  const code = (body.code || "").trim();
  const secure = isSecureRequest(req);

  if (!phone || !password) {
    return NextResponse.json(
      { error: "phone and password required" },
      { status: 400 }
    );
  }

  try {
    // Step 1 — hand out a captcha for the user to read.
    if (!code) {
      return await captchaResponse(undefined, 200, secure);
    }

    // Step 2 — the user typed a captcha code.
    if (!/^[a-zA-Z0-9]{4}$/.test(code)) {
      return NextResponse.json(
        { error: "请输入 4 位验证码" },
        { status: 400 }
      );
    }

    const session = readLoginSession(req);
    if (!session) {
      return await captchaResponse("验证码已过期，请重新输入", 409, secure);
    }

    try {
      const credential = await authenticate(
        session.session_id,
        session.session_key,
        phone,
        password,
        code
      );
      await clearLoginSessionCookie();
      return NextResponse.json(credential);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("INVALID_IDENTIFY_CODE")) {
        return await captchaResponse("验证码错误，请重新输入", 401, secure);
      }
      return NextResponse.json({ error: msg }, { status: 401 });
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `获取验证码失败: ${msg}` }, { status: 502 });
  }
}
