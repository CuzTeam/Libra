import CryptoJS from "crypto-js";

export function coverHash(url: string): string {
  return CryptoJS.MD5(url).toString();
}

export function coverStatic(url: string, size: "sm" | "lg" = "sm"): string {
  if (!url) return "";
  return `/covers/${size}/${coverHash(url)}.webp`;
}

export function coverFallback(url: string, size: "sm" | "lg" = "sm"): string {
  if (!url) return "";
  const w = size === "sm" ? 200 : 400;
  return `/api/cover?w=${w}&q=70&url=${encodeURIComponent(url)}`;
}
