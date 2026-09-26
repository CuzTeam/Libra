/**
 * Client-side auth helpers.
 *
 * The smartedu access token is kept in localStorage under
 * `smartedu_credential` (legacy key). Auth related cookies — including the
 * short-lived login session used while the user solves the captcha — are
 * cleared together with it so that an expired login never leaves stale
 * credentials behind.
 */

export interface Credential {
  access_token: string;
  mac_key: string;
}

export const CREDENTIAL_STORAGE_KEY = "smartedu_credential";
export const LOGIN_SESSION_COOKIE = "libra_login_session";

/** Cookie names the app may set for auth/session purposes. */
const AUTH_COOKIE_NAMES = [LOGIN_SESSION_COOKIE, CREDENTIAL_STORAGE_KEY];

/** Parse the `exp` claim from a JWT without verifying it. */
function readJwtExpiry(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

export function readCredential(): Credential | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(CREDENTIAL_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Credential>;
    if (!parsed.access_token || !parsed.mac_key) return null;
    return { access_token: parsed.access_token, mac_key: parsed.mac_key };
  } catch {
    return null;
  }
}

export function writeCredential(credential: Credential) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CREDENTIAL_STORAGE_KEY, JSON.stringify(credential));
}

export function clearAuthCookies() {
  if (typeof document === "undefined") return;
  for (const name of AUTH_COOKIE_NAMES) {
    document.cookie = `${name}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
}

/**
 * Remove every trace of the current login: localStorage credential and any
 * auth cookies. Callers should also hit `/api/logout` so the server can clear
 * its httpOnly login-session cookie.
 */
export function clearCredential() {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(CREDENTIAL_STORAGE_KEY);
  }
  clearAuthCookies();
}

/** True when the stored access token is expired (or about to expire). */
export function isCredentialExpired(credential: Credential, skewSeconds = 30): boolean {
  const exp = readJwtExpiry(credential.access_token);
  if (exp === null) return false;
  return Date.now() >= (exp - skewSeconds) * 1000;
}
