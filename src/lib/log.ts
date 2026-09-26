/**
 * Console logging helpers shared by server and client code.
 *
 * User-facing messages always go through the toast/alert layer (`@/lib/notify`
 * on the client); this module only owns the `console` half so routes can log
 * full detail without ever leaking it into the UI.
 */

const PREFIX = "[Libra]";

export function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export function logInfo(scope: string, ...detail: unknown[]) {
  console.log(`${PREFIX} ${scope}`, ...detail);
}

export function logWarn(scope: string, ...detail: unknown[]) {
  console.warn(`${PREFIX} ${scope}`, ...detail);
}

export function logError(scope: string, ...detail: unknown[]) {
  console.error(`${PREFIX} ${scope}`, ...detail);
}
