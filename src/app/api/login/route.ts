import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createSession,
  getCaptchaImage,
  authenticate,
  SmartEduError,
} from "@/lib/smartedu";
import { LOGIN_SESSION_COOKIE } from "@/lib/auth";
import { logError, logInfo, logWarn } from "@/lib/log";

/**
 * Two-step login:
 *
 *  1. `POST { phone, password }` — creates a smartedu session and returns the
 *     captcha image for the user to read. The session is kept in an httpOnly
 *     cookie so the second step can reuse it server-side.
 *  2. `POST { phone, password, code }` — submits the captcha the user typed.
 *     On a wrong code a fresh captcha is returned so the user can retry
 *     without re-entering their credentials.
 *
 * Responses only ever carry short, user-facing messages. Upstream payloads are
 * written to the console (`[Libra] login ...`) and never sent to the browser.
 */

const LOGIN_SESSION_MAX_AGE = 300; // seconds
const SCOPE = "login";

/** smartedu error code (suffix) → short user-facing message. */
const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_IDENTIFY_CODE: "验证码错误，请重新输入",
  IDENTIFY_CODE_EXPIRED: "验证码已过期，请重新获取",
  PASSWORD_NOT_CORRECT: "用户名或密码错误",
  LOGIN_NAME_NOT_CORRECT: "手机号或账号不正确",
  USER_NOT_EXIST: "账号不存在",
  USER_NOT_FOUND: "账号不存在",
  ACCOUNT_NOT_EXIST: "账号不存在",
  ACCOUNT_LOCKED: "账号已被锁定，请稍后再试",
  ACCOUNT_DISABLED: "账号已被停用",
};

function authErrorMessage(code: string): string | null {
  const key = code.split("/").pop() || code;
  return AUTH_ERROR_MESSAGES[key] || null;
}

function isCaptchaError(code: string): boolean {
  return code.includes("INVALID_IDENTIFY_CODE");
}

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
  logInfo(SCOPE, `captcha issued (status ${status})${error ? `: ${error}` : ""}`);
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
    logWarn(SCOPE, "invalid request body");
    return NextResponse.json({ error: "请求格式不正确" }, { status: 400 });
  }

  const phone = (body.phone || "").trim();
  const password = body.password || "";
  const code = (body.code || "").trim();
  const secure = isSecureRequest(req);

  if (!phone || !password) {
    return NextResponse.json(
      { error: "请输入手机号和密码" },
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
      return await captchaResponse("验证码已过期，请重新获取", 409, secure);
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
      logInfo(SCOPE, "login succeeded");
      return NextResponse.json(credential);
    } catch (e: unknown) {
      if (e instanceof SmartEduError) {
        logWarn(SCOPE, "authenticate rejected", e.code, e.status, e.detail);
        const message = authErrorMessage(e.code);
        if (isCaptchaError(e.code)) {
          return await captchaResponse(message || "验证码错误，请重新输入", 401, secure);
        }
        return NextResponse.json(
          { error: message || "登录失败，请稍后重试", retry: "credentials" },
          { status: 401 }
        );
      }
      logError(SCOPE, "authenticate failed", e);
      return NextResponse.json({ error: "登录失败，请稍后重试" }, { status: 401 });
    }
  } catch (e: unknown) {
    logError(SCOPE, "captcha session failed", e);
    const cause = (e as { cause?: unknown }).cause;
    const detail = [
      e instanceof Error ? `${e.name}: ${e.message}` : String(e),
      cause instanceof Error ? `cause: ${cause.name}: ${cause.message}` : cause ? `cause: ${String(cause)}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    return NextResponse.json(
      { error: "获取验证码失败，请稍后重试", upstream: detail },
      { status: 502 }
    );
  }
}
