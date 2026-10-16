import { filterTextbooks, getTextbooks, summarizeTextbook } from "@/lib/catalog";
import { logError, logWarn } from "@/lib/log";
import type { Credential } from "@/lib/smartedu";
import { fetchTextbookDetail, generateNdAuth } from "@/lib/smartedu";

const SCOPE = "mcp";

/** Largest PDF returned inline. Base64 of this stays within a typical function response. */
const MAX_INLINE_BYTES = 2_500_000;

const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const PREFERRED_PROTOCOL = "2025-03-26";

type RpcId = string | number | null;

interface RpcRequest {
  jsonrpc: "2.0";
  id: RpcId;
  method: string;
  params?: unknown;
}

export type McpResult =
  | { kind: "accepted" }
  | { kind: "json"; status: number; body: unknown };

interface ToolContent {
  type: "text" | "resource";
  text?: string;
  resource?: {
    uri: string;
    mimeType: string;
    blob: string;
  };
}

interface ToolResult {
  content: ToolContent[];
  isError?: boolean;
}

const TOOLS = [
  {
    name: "search_textbooks",
    description: "按学科、年级、出版社、册次或书名搜索智慧教育平台教材。不填条件时返回目录的前若干条，并附总数。",
    inputSchema: {
      type: "object",
      properties: {
        stage: { type: "string", description: "学段。如 小学、primary、初中、junior、高中、senior、特殊教育、special" },
        subject: { type: "string", description: "学科。中文或英文标签，如 语文、chinese、生物学、biology、信息科技、ict" },
        grade: { type: "string", description: "年级。如 七年级、g7、高中、hs、高一、g10" },
        publisher: { type: "string", description: "出版社。中文或英文标签，如 人教版、pep、统编版、nce" },
        volume: { type: "string", description: "册次。如上册、1、必修 下册、required-lower" },
        title: { type: "string", description: "书名，模糊匹配" },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "返回条数，默认 20" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_textbook",
    description: "按教材 id 查看详情，包括是否有可下载的 PDF。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "教材 id，来自 search_textbooks" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "download_textbook",
    description: "用当前 Bearer 里的登录凭据下载教材 PDF。文件不超过 2.5MB 时以 base64 返回；更大则只返回大小。",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "教材 id" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
];

function rpcResult(id: RpcId, result: unknown) {
  return { jsonrpc: "2.0" as const, id, result };
}

function rpcError(id: RpcId, code: number, message: string) {
  return { jsonrpc: "2.0" as const, id, error: { code, message } };
}

function textResult(text: string, isError = false): ToolResult {
  return { content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) };
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function optionalString(args: Record<string, unknown>, key: string): string | null {
  const value = args[key];
  if (value == null || value === "") return null;
  if (typeof value !== "string") return null;
  return value;
}

function negotiateProtocol(requested: unknown): string {
  return typeof requested === "string" && PROTOCOL_VERSIONS.includes(requested)
    ? requested
    : PREFERRED_PROTOCOL;
}

function isRequest(value: unknown): value is RpcRequest {
  const message = asObject(value);
  return Boolean(
    message &&
      message.jsonrpc === "2.0" &&
      typeof message.method === "string" &&
      "id" in message &&
      message.id !== undefined &&
      (typeof message.id === "string" || typeof message.id === "number" || message.id === null)
  );
}

function isNotification(value: unknown): boolean {
  const message = asObject(value);
  return Boolean(
    message &&
      message.jsonrpc === "2.0" &&
      typeof message.method === "string" &&
      !("id" in message)
  );
}

async function callTool(name: string, args: Record<string, unknown>, credential: Credential): Promise<ToolResult> {
  if (name === "search_textbooks") return searchTextbooks(args);
  if (name === "get_textbook") return getTextbook(args);
  if (name === "download_textbook") return downloadTextbook(args, credential);
  return textResult(`未知工具: ${name}`, true);
}

async function searchTextbooks(args: Record<string, unknown>): Promise<ToolResult> {
  const rawLimit = args.limit;
  const limit = typeof rawLimit === "number" && Number.isFinite(rawLimit)
    ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
    : 20;
  let books;
  try {
    books = await getTextbooks();
  } catch (error: unknown) {
    logError(SCOPE, "catalog fetch failed", error);
    return textResult("教材列表加载失败，请稍后重试", true);
  }
  const matched = filterTextbooks(books, {
    stage: optionalString(args, "stage"),
    subject: optionalString(args, "subject"),
    grade: optionalString(args, "grade"),
    publisher: optionalString(args, "publisher"),
    volume: optionalString(args, "volume"),
    title: optionalString(args, "title"),
  });
  return textResult(JSON.stringify({
    total: matched.length,
    returned: Math.min(limit, matched.length),
    textbooks: matched.slice(0, limit).map(summarizeTextbook),
  }));
}

async function getTextbook(args: Record<string, unknown>): Promise<ToolResult> {
  const id = optionalString(args, "id");
  if (!id) return textResult("请提供教材 id", true);
  try {
    const detail = await fetchTextbookDetail(id);
    return textResult(JSON.stringify({
      ...summarizeTextbook(detail),
      has_pdf: Boolean(detail.pdf_url),
    }));
  } catch (error: unknown) {
    logWarn(SCOPE, "detail fetch failed", id, error);
    return textResult("教材未找到", true);
  }
}

async function readCapped(response: Response): Promise<{ bytes: Uint8Array } | { tooLarge: number }> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_INLINE_BYTES) {
    await response.body?.cancel();
    return { tooLarge: declared };
  }
  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > MAX_INLINE_BYTES) return { tooLarge: bytes.byteLength };
    return { bytes };
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_INLINE_BYTES) {
      await reader.cancel();
      return { tooLarge: size };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes };
}

async function downloadTextbook(args: Record<string, unknown>, credential: Credential): Promise<ToolResult> {
  const id = optionalString(args, "id");
  if (!id) return textResult("请提供教材 id", true);
  try {
    const detail = await fetchTextbookDetail(id);
    if (!detail.pdf_url) return textResult("该教材暂无可下载的文件", true);
    const response = await fetch(detail.pdf_url, {
      headers: {
        "x-nd-auth": generateNdAuth(credential, "GET", detail.pdf_url),
        Referer: "https://basic.smartedu.cn/",
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 401 || response.status === 403) {
      logWarn(SCOPE, "upstream rejected download", id, response.status);
      await response.body?.cancel();
      return textResult("登录状态已失效，请重新登录", true);
    }
    if (!response.ok) {
      logWarn(SCOPE, "download failed", id, response.status);
      await response.body?.cancel();
      return textResult("教材文件获取失败，请稍后重试", true);
    }
    const file = await readCapped(response);
    if ("tooLarge" in file) {
      return textResult(JSON.stringify({
        id: detail.id,
        title: detail.title,
        bytes: file.tooLarge,
        inline: false,
        message: "文件超过 2.5MB，未内联返回",
      }));
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            id: detail.id,
            title: detail.title,
            bytes: file.bytes.byteLength,
            inline: true,
            mime_type: "application/pdf",
          }),
        },
        {
          type: "resource",
          resource: {
            uri: `libra://textbooks/${detail.id}.pdf`,
            mimeType: "application/pdf",
            blob: Buffer.from(file.bytes).toString("base64"),
          },
        },
      ],
    };
  } catch (error: unknown) {
    logError(SCOPE, "download failed", id, error);
    return textResult("教材文件获取失败，请稍后重试", true);
  }
}

async function dispatch(request: RpcRequest, credential: Credential): Promise<unknown> {
  const { id, method, params } = request;
  const paramObject = asObject(params);

  if (method === "initialize") {
    return rpcResult(id, {
      protocolVersion: negotiateProtocol(paramObject?.protocolVersion),
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "libra", version: "1.0.0", title: "Libra" },
      instructions: "搜索并下载智慧教育平台教材。可用工具：search_textbooks、get_textbook、download_textbook。身份来自 MCP Bearer。",
    });
  }

  if (method === "ping") return rpcResult(id, {});

  if (method === "tools/list") return rpcResult(id, { tools: TOOLS });

  if (method === "tools/call") {
    const name = paramObject?.name;
    if (typeof name !== "string" || !name) {
      return rpcError(id, -32602, "Invalid params");
    }
    const args = asObject(paramObject?.arguments) ?? {};
    const result = await callTool(name, args, credential);
    return rpcResult(id, result);
  }

  return rpcError(id, -32601, "Method not found");
}

/**
 * Handle one Streamable HTTP POST body. Notifications get 202; requests get
 * a single JSON-RPC object or a batch array.
 */
export async function handleMcpBody(body: unknown, credential: Credential): Promise<McpResult> {
  const messages = Array.isArray(body) ? body : [body];
  if (messages.length === 0) {
    return { kind: "json", status: 400, body: rpcError(null, -32600, "Invalid request") };
  }

  const responses: unknown[] = [];
  for (const message of messages) {
    if (isNotification(message)) continue;
    if (!isRequest(message)) {
      responses.push(rpcError(null, -32600, "Invalid request"));
      continue;
    }
    responses.push(await dispatch(message, credential));
  }

  if (responses.length === 0) return { kind: "accepted" };
  return {
    kind: "json",
    status: 200,
    body: Array.isArray(body) ? responses : responses[0],
  };
}
