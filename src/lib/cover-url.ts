import CryptoJS from "crypto-js";
import { logWarn } from "@/lib/log";

export function coverHash(url: string): string {
  return CryptoJS.MD5(url).toString();
}

let manifest: Record<string, boolean> | null | undefined = undefined;

async function loadManifest() {
  if (manifest !== undefined) return;
  // Client-only static asset: a relative fetch cannot resolve during SSR.
  if (typeof window === "undefined") return;
  try {
    const resp = await fetch("/covers/manifest.json");
    if (resp.ok) {
      manifest = await resp.json();
    } else {
      logWarn("cover", "manifest unavailable", resp.status);
      manifest = null;
    }
  } catch (e: unknown) {
    logWarn("cover", "manifest load failed", e);
    manifest = null;
  }
}

let manifestPromise: Promise<void> | null = null;

export function initCoverManifest() {
  if (!manifestPromise) {
    manifestPromise = loadManifest();
  }
  return manifestPromise;
}

export function coverStatic(url: string, size: "sm" | "lg" = "sm"): string {
  if (!url) return "";
  const hash = coverHash(url);
  if (manifest && manifest[hash]) {
    return `/covers/${size}/${hash}.webp`;
  }
  return coverFallback(url, size);
}

export function coverFallback(url: string, size: "sm" | "lg" = "sm"): string {
  if (!url) return "";
  const w = size === "sm" ? 200 : 400;
  return `/api/cover?w=${w}&q=70&url=${encodeURIComponent(url)}`;
}
