import type { Credential } from "@/lib/auth";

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
