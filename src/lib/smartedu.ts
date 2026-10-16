/**
 * Smartedu API logic — DES encryption, MAC signature, and API calls.
 * TypeScript port of the Python smartedu package.
 */

import crypto from "node:crypto";
import CryptoJS from "crypto-js";

export const APP_ID = "e5649925-441d-4a53-b525-51a2f1c4e0a8";
const CONFUSE = "\xa3\xac\xa1\xa3fdjf,jkgfkl";
const UC_GATEWAY = "https://uc-gateway.ykt.eduyun.cn";
const CATALOG_VERSION_URL =
  "https://s-file-1.ykt.cbern.com.cn/zxx/ndrs/resources/tch_material/version/data_version.json";
const DETAIL_URL_TEMPLATE =
  "https://s-file-1.ykt.cbern.com.cn/zxx/ndrv2/resources/tch_material/details/{id}.json";

export interface Credential {
  access_token: string;
  mac_key: string;
}

/**
 * Error raised by the smartedu gateway. `code`/`message` come from the
 * upstream body so callers can map them to a short user-facing message, while
 * `detail` keeps the raw payload for console logging only.
 */
export class SmartEduError extends Error {
  readonly code: string;
  readonly status: number;
  readonly detail: string;

  constructor(code: string, message: string, status: number, detail: string) {
    super(message || code);
    this.name = "SmartEduError";
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export interface Textbook {
  id: string;
  title: string;
  stage: string;
  subject: string;
  grade: string;
  publisher: string;
  volume: string;
  cover_url: string;
  format: string;
  size: number;
}

export interface TextbookDetail extends Textbook {
  pdf_url: string;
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

export function generateNdAuth(
  credential: Credential,
  method: string,
  url: string
): string {
  const parsed = new URL(url);
  const ts = Date.now();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  const nonce = `${ts}:${rand}`;
  const signString = `${nonce}\n${method}\n${parsed.pathname}\n${parsed.hostname}\n`;
  const sig = crypto
    .createHmac("sha256", credential.mac_key)
    .update(signString)
    .digest("base64");
  return `MAC id="${credential.access_token}",nonce="${nonce}",mac="${sig}"`;
}

// --- Login ---

export async function createSession(): Promise<{
  session_id: string;
  session_key: string;
}> {
  const deviceId = generateDeviceId();
  const resp = await fetch(`${UC_GATEWAY}/v1.1/sessions`, {
    method: "POST",
    headers: {
      Origin: "https://auth.smartedu.cn",
      "SDP-APP-ID": APP_ID,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ device_id: deviceId }),
  });
  if (!resp.ok) throw new Error(`Session creation failed: ${resp.status}`);
  return resp.json();
}

export async function getCaptchaImage(sessionId: string): Promise<Buffer> {
  const resp = await fetch(
    `${UC_GATEWAY}/v1.1/sessions/${sessionId}/identify_code`,
    {
      headers: { Origin: "https://auth.smartedu.cn", "SDP-APP-ID": APP_ID },
    }
  );
  if (!resp.ok) throw new Error(`Captcha fetch failed: ${resp.status}`);
  return Buffer.from(await resp.arrayBuffer());
}

export async function authenticate(
  sessionId: string,
  sessionKey: string,
  phone: string,
  password: string,
  captchaCode: string
): Promise<Credential> {
  const pwdMd5 = crypto
    .createHash("md5")
    .update(Buffer.from(password + CONFUSE, "latin1"))
    .digest("hex");
  const encName = desEncrypt(phone, sessionKey);
  const encPwd = desEncrypt(pwdMd5, sessionKey);

  const resp = await fetch(`${UC_GATEWAY}/v1.1/tokens`, {
    method: "POST",
    headers: {
      Origin: "https://auth.smartedu.cn",
      "SDP-APP-ID": APP_ID,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session_id: sessionId,
      login_name: encName,
      password: encPwd,
      identify_code: captchaCode,
    }),
  });
  if (!resp.ok) {
    const text = await resp.text();
    let code = "";
    let message = "";
    try {
      const parsed = JSON.parse(text) as { code?: string; message?: string };
      code = parsed.code || "";
      message = parsed.message || "";
    } catch {
      // Upstream returned a non-JSON body; keep the raw text in `detail`.
    }
    throw new SmartEduError(
      code || `HTTP_${resp.status}`,
      message,
      resp.status,
      text
    );
  }
  const data = await resp.json();
  return {
    access_token: data.access_token,
    mac_key: desDecrypt(data.mac_key, sessionKey),
  };
}

function generateDeviceId(): string {
  const uid = crypto.randomUUID();
  const r = `Win10/Chrome147/${uid}`;
  const md5Hex = crypto
    .createHash("md5")
    .update(Buffer.from(r + CONFUSE, "latin1"))
    .digest("hex");
  const checkChar = Buffer.from(md5Hex).toString("base64")[2];
  return `${checkChar}w${r}`;
}

// --- Catalog ---

export async function fetchAllTextbooks(): Promise<Textbook[]> {
  const versionResp = await fetch(CATALOG_VERSION_URL, { cache: "no-store" });
  const version = await versionResp.json();
  const urls: string[] = version.urls.split(",");

  const allItems = await Promise.all(
    urls.map(async (url) => {
      const resp = await fetch(url, { cache: "no-store" });
      const items: Record<string, unknown>[] = await resp.json();
      return items.map(parseTextbook);
    })
  );
  return allItems.flat();
}

export async function fetchTextbookDetail(
  textbookId: string
): Promise<TextbookDetail> {
  const url = DETAIL_URL_TEMPLATE.replace("{id}", textbookId);
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Detail fetch failed: ${resp.status}`);
  const raw = await resp.json();
  return parseTextbookDetail(raw);
}

// --- Parsers ---

function parseTextbook(raw: Record<string, unknown>): Textbook {
  let title = (raw.title as string) || "";
  if (!title) {
    const gt = raw.global_title as Record<string, string> | undefined;
    title = gt?.["zh-CN"] || "";
  }

  const tagList = (raw.tag_list as Array<Record<string, string>>) || [];
  const tags: Record<string, string> = {};
  for (const t of tagList) {
    tags[t.tag_dimension_id] = t.tag_name;
  }

  const cp = (raw.custom_properties as Record<string, unknown>) || {};
  const thumbs = (cp.thumbnails as string[]) || [];

  return {
    id: raw.id as string,
    title,
    stage: tags["zxxxd"] || "",
    subject: tags["zxxxk"] || "",
    grade: tags["zxxnj"] || "",
    publisher: tags["zxxbb"] || "",
    volume: tags["zxxcc"] || "",
    cover_url: thumbs[0] || "",
    format: (cp.format as string) || "",
    size: Number(cp.size) || 0,
  };
}

function parseTextbookDetail(raw: Record<string, unknown>): TextbookDetail {
  const base = parseTextbook(raw);
  let pdfUrl = "";

  const tiItems =
    (raw.ti_items as Array<Record<string, unknown>>) || [];
  for (const ti of tiItems) {
    const storage = (ti.ti_storage as string) || "";
    const storages = (ti.ti_storages as string[]) || [];
    if (storage.endsWith(".pdf") && storages.length > 0) {
      pdfUrl = storages[0];
    }
  }

  return { ...base, pdf_url: pdfUrl };
}
