/**
 * Browser-side smartedu login flow.
 *
 * The platform's auth gateway sits behind a WAF that answers server-side
 * requests from overseas datacenters (for example Vercel's `iad1` region) with
 * a 418 "系统升级维护" page, so the login handshake runs in the user's browser —
 * the same place the official site performs it. The gateway allows cross-origin
 * requests (`Access-Control-Allow-Origin: *`).
 */

import CryptoJS from "crypto-js";

export const APP_ID = "e5649925-441d-4a53-b525-51a2f1c4e0a8";

const CONFUSE = "\xa3\xac\xa1\xa3fdjf,jkgfkl";
const UC_GATEWAY = "https://uc-gateway.ykt.eduyun.cn";

export interface AuthSession {
  session_id: string;
  session_key: string;
}

export interface Credential {
  access_token: string;
  mac_key: string;
}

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

const CAPTCHA_ERRORS = ["INVALID_IDENTIFY_CODE", "IDENTIFY_CODE_EXPIRED"];
const CREDENTIAL_ERRORS = [
  "PASSWORD_NOT_CORRECT",
  "LOGIN_NAME_NOT_CORRECT",
  "USER_NOT_EXIST",
  "USER_NOT_FOUND",
  "ACCOUNT_NOT_EXIST",
];

export class SmartEduAuthError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message || code);
    this.name = "SmartEduAuthError";
    this.code = code;
    this.status = status;
  }

  get isCaptchaError(): boolean {
    return CAPTCHA_ERRORS.some((code) => this.code.includes(code));
  }

  get isCredentialError(): boolean {
    return CREDENTIAL_ERRORS.some((code) => this.code.includes(code));
  }

  get userMessage(): string {
    const key = this.code.split("/").pop() || this.code;
    return AUTH_ERROR_MESSAGES[key] ?? "登录失败，请稍后重试";
  }
}

// --- Crypto ---

export function desEncrypt(plaintext: string, key: string): string {
  const keyWords = CryptoJS.enc.Utf8.parse(key.padEnd(8, "\0").slice(0, 8));
  const data = CryptoJS.enc.Utf8.parse(plaintext);
  const encrypted = CryptoJS.DES.encrypt(data, keyWords, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  });
  return encrypted.toString();
}

export function desDecrypt(cipherB64: string, key: string): string {
  const keyWords = CryptoJS.enc.Utf8.parse(key.padEnd(8, "\0").slice(0, 8));
  const decrypted = CryptoJS.DES.decrypt(cipherB64, keyWords, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  });
  return decrypted.toString(CryptoJS.enc.Utf8);
}

function randomUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    const nibble = char === "x" ? value : (value & 0x3) | 0x8;
    return nibble.toString(16);
  });
}

/** Same device fingerprint the official client sends. */
function generateDeviceId(): string {
  const uid = randomUuid();
  const fingerprint = `Win10/Chrome147/${uid}`;
  const md5Hex = CryptoJS.MD5(
    CryptoJS.enc.Latin1.parse(fingerprint + CONFUSE)
  ).toString(CryptoJS.enc.Hex);
  const checkChar = btoa(md5Hex)[2];
  return `${checkChar}w${fingerprint}`;
}

// --- API ---

async function authErrorFromResponse(resp: Response): Promise<SmartEduAuthError> {
  const text = await resp.text();
  try {
    const parsed = JSON.parse(text) as { code?: string; message?: string };
    return new SmartEduAuthError(
      parsed.code || `HTTP_${resp.status}`,
      parsed.message || "",
      resp.status
    );
  } catch {
    return new SmartEduAuthError(`HTTP_${resp.status}`, "", resp.status);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("image read failed"));
    reader.readAsDataURL(blob);
  });
}

/** Open a smartedu login session. The session key DES-encrypts the credentials. */
export async function createSession(): Promise<AuthSession> {
  const resp = await fetch(`${UC_GATEWAY}/v1.1/sessions`, {
    method: "POST",
    headers: {
      "SDP-APP-ID": APP_ID,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ device_id: generateDeviceId() }),
  });
  if (!resp.ok) throw await authErrorFromResponse(resp);
  return (await resp.json()) as AuthSession;
}

/** Data URL of the captcha image for the session. */
export async function fetchCaptchaImage(sessionId: string): Promise<string> {
  const resp = await fetch(
    `${UC_GATEWAY}/v1.1/sessions/${sessionId}/identify_code`,
    { headers: { "SDP-APP-ID": APP_ID } }
  );
  if (!resp.ok) throw await authErrorFromResponse(resp);
  return blobToDataUrl(await resp.blob());
}

/** Exchange phone + password + captcha for an access token. */
export async function authenticate(
  session: AuthSession,
  phone: string,
  password: string,
  captchaCode: string
): Promise<Credential> {
  const pwdMd5 = CryptoJS.MD5(
    CryptoJS.enc.Latin1.parse(password + CONFUSE)
  ).toString(CryptoJS.enc.Hex);
  const resp = await fetch(`${UC_GATEWAY}/v1.1/tokens`, {
    method: "POST",
    headers: {
      "SDP-APP-ID": APP_ID,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session_id: session.session_id,
      login_name: desEncrypt(phone, session.session_key),
      password: desEncrypt(pwdMd5, session.session_key),
      identify_code: captchaCode,
    }),
  });
  if (!resp.ok) throw await authErrorFromResponse(resp);
  const data = (await resp.json()) as { access_token: string; mac_key: string };
  return {
    access_token: data.access_token,
    mac_key: desDecrypt(data.mac_key, session.session_key),
  };
}
