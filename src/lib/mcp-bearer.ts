import type { Credential } from "@/lib/auth";

/** Streamable HTTP endpoint clients should connect to. */
export const MCP_SERVER_PATH = "/mcp";

/** Transport shown to MCP clients. */
export const MCP_PROTOCOL = "Streamable";

/**
 * MCP bearer for the signed-in user.
 *
 * The token is the standard Base64 encoding of the credential JSON
 * (`access_token` and `mac_key`). Callers send it as
 * `Authorization: Bearer <token>`.
 */
export function encodeMcpBearer(credential: Credential): string {
  const payload = JSON.stringify({
    access_token: credential.access_token,
    mac_key: credential.mac_key,
  });
  const bytes = new TextEncoder().encode(payload);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function mcpServerUrl(origin: string): string {
  return new URL(MCP_SERVER_PATH, origin).toString();
}

export function mcpAuthorizationHeader(credential: Credential): string {
  return `Authorization: Bearer ${encodeMcpBearer(credential)}`;
}

/** Inverse of {@link encodeMcpBearer}. Returns null when the token is not a credential. */
export function decodeMcpBearer(token: string): Credential | null {
  try {
    const binary = atob(token.trim());
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<Credential>;
    if (!parsed.access_token || !parsed.mac_key) return null;
    if (typeof parsed.access_token !== "string" || typeof parsed.mac_key !== "string") return null;
    return { access_token: parsed.access_token, mac_key: parsed.mac_key };
  } catch {
    return null;
  }
}
