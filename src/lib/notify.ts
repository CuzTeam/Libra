"use client";

/**
 * Single entry point for user-facing notifications.
 *
 * Every exception / warning / info message is shown as a short toast (the
 * app's alert layer) and mirrored to the console with full detail. Never put a
 * raw upstream error payload into the UI.
 */

import { toast } from "@/lib/toast";
import { logError, logInfo, logWarn } from "@/lib/log";

export function notifySuccess(scope: string, message: string, ...detail: unknown[]) {
  logInfo(scope, message, ...detail);
  toast("success", message);
}

export function notifyInfo(scope: string, message: string, ...detail: unknown[]) {
  logInfo(scope, message, ...detail);
  toast("info", message);
}

export function notifyWarning(scope: string, message: string, ...detail: unknown[]) {
  logWarn(scope, message, ...detail);
  toast("warning", message);
}

export function notifyError(scope: string, message: string, ...detail: unknown[]) {
  logError(scope, message, ...detail);
  toast("error", message);
}
