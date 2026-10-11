import { randomUUID } from "node:crypto";
import { isCredentialExpired } from "@/lib/auth";
import { logWarn } from "@/lib/log";
import { decodeMcpBearer } from "@/lib/mcp-bearer";
import { handleMcpBody } from "@/lib/mcp-server";
import type { Credential } from "@/lib/smartedu";

export const runtime = "nodejs";
export const maxDuration = 60;

const PROTOCOL_VERSIONS = new Set(["2025-06-18", "2025-03-26", "2024-11-05"]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, WWW-Authenticate",
};

function withCors(response: Response, sessionId?: string | null): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value);
  if (sessionId) headers.set("Mcp-Session-Id", sessionId);
  return new Response(response.body, { status: response.status, headers });
}

function json(status: number, body: unknown, sessionId?: string | null): Response {
  return withCors(Response.json(body, { status }), sessionId);
}

function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

function readCredential(request: Request): Credential | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return null;
  const credential = decodeMcpBearer(match[1]);
  if (!credential || isCredentialExpired(credential)) return null;
  return credential;
}

function unauthorized(): Response {
  return json(401, { error: "登录状态已失效，请重新登录" });
}

function sessionIdFor(request: Request, initialize: boolean): string | null {
  return request.headers.get("mcp-session-id") || (initialize ? randomUUID() : null);
}

function acceptsJson(request: Request): boolean {
  const accept = request.headers.get("accept");
  if (!accept) return true;
  return accept.includes("application/json") || accept.includes("text/event-stream") || accept.includes("*/*");
}

export function OPTIONS() {
  return withCors(new Response(null, { status: 204 }));
}

/** Stateless server: no server-initiated SSE stream. */
export function GET() {
  return json(405, { error: "Method not allowed" });
}

export function DELETE() {
  return json(405, { error: "Method not allowed" });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return json(403, { error: "Forbidden" });
  }
  if (!acceptsJson(request)) {
    return json(406, { error: "Not acceptable" });
  }

  const protocol = request.headers.get("mcp-protocol-version");
  if (protocol && !PROTOCOL_VERSIONS.has(protocol)) {
    return json(400, { error: "Unsupported MCP-Protocol-Version" });
  }

  const credential = readCredential(request);
  if (!credential) {
    logWarn("mcp", "rejected bearer");
    const response = unauthorized();
    response.headers.set("WWW-Authenticate", "Bearer");
    return response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch (error: unknown) {
    logWarn("mcp", "invalid json", error);
    return json(400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }

  const initialize = Array.isArray(body)
    ? body.some((message) => message && typeof message === "object" && (message as { method?: string }).method === "initialize")
    : Boolean(body && typeof body === "object" && (body as { method?: string }).method === "initialize");
  const sessionId = sessionIdFor(request, initialize);

  const result = await handleMcpBody(body, credential);
  if (result.kind === "accepted") {
    return withCors(new Response(null, { status: 202 }), sessionId);
  }
  return json(result.status, result.body, sessionId);
}
