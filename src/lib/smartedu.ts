/**
 * Smartedu server-side API logic — catalog lookups and the MAC signature used
 * to download textbook files. The login handshake lives in `smartedu-auth.ts`
 * and runs in the browser (see that module for why).
 */

import crypto from "node:crypto";

const CATALOG_VERSION_URL =
  "https://s-file-1.ykt.cbern.com.cn/zxx/ndrs/resources/tch_material/version/data_version.json";
const DETAIL_URL_TEMPLATE =
  "https://s-file-1.ykt.cbern.com.cn/zxx/ndrv2/resources/tch_material/details/{id}.json";

export interface Credential {
  access_token: string;
  mac_key: string;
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

// --- Download signature ---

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
