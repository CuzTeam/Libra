"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeftIcon, CloudOffIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatePanel } from "@/components/state-panel";
import { useApp } from "@/components/app-context";
import { coverStatic } from "@/lib/cover-url";
import { logError } from "@/lib/log";
import { notifySuccess } from "@/lib/notify";
import { useDelayedFlag } from "@/hooks/use-delayed-flag";
import { cn } from "@/lib/utils";

interface BookDetail {
  id: string;
  title: string;
  subject: string;
  grade: string;
  publisher: string;
  volume: string;
  cover_url: string;
  size: number;
}

function formatBytes(bytes: number): string {
  if (!bytes) return "0 MB";
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { credential, handleAuthExpired } = useApp();
  const [book, setBook] = useState<BookDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [coverFailed, setCoverFailed] = useState(false);
  const [progress, setProgress] = useState<{ received: number; total: number } | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const showSkeleton = useDelayedFlag(loading, 300, 500);

  const load = useCallback(async () => {
    try {
      const resp = await fetch(`/api/books?id=${id}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0) {
        setBook(data[0]);
        setCoverFailed(false);
        setError("");
      } else {
        setError("没有找到这本教材");
      }
    } catch (e: unknown) {
      logError("book", "detail fetch failed", e);
      setError("教材详情没有加载出来");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // The first read; every state write happens after the fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function retry() {
    setLoading(true);
    setError("");
    void load();
  }

  useEffect(() => () => abortRef.current?.abort(), []);

  function cancelDownload() {
    abortRef.current?.abort();
    abortRef.current = null;
    setProgress(null);
  }

  async function handleDownload() {
    if (!credential || progress) return;
    setDownloadError("");
    const controller = new AbortController();
    abortRef.current = controller;
    const estimated = book?.size ?? 0;
    setProgress({ received: 0, total: estimated });

    try {
      const resp = await fetch(`/api/pdf/${id}`, {
        headers: {
          "x-access-token": credential.access_token,
          "x-mac-key": credential.mac_key,
        },
        signal: controller.signal,
      });
      if (resp.status === 401 || resp.status === 403) {
        // Token expired: clear cookies/local credential and ask to log in again.
        handleAuthExpired();
        return;
      }
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        setDownloadError(data.error || "下载失败，请稍后重试");
        return;
      }

      const declared = Number(resp.headers.get("content-length")) || 0;
      const total = declared || estimated;
      const reader = resp.body?.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      let tick = 0;

      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          chunks.push(value);
          received += value.length;
          const now = performance.now();
          if (now - tick > 100) {
            tick = now;
            setProgress({ received, total });
          }
        }
      } else {
        const buffer = new Uint8Array(await resp.arrayBuffer());
        chunks.push(buffer);
        received = buffer.length;
      }

      setProgress({ received, total: total || received });
      const blob = new Blob(chunks as BlobPart[], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${book?.title || id}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
      notifySuccess("download", "下载完成");
    } catch (e: unknown) {
      if ((e as Error).name === "AbortError") return;
      logError("download", "pdf download failed", e);
      setDownloadError("下载中断，可以重试");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setProgress(null);
    }
  }

  if (showSkeleton || (loading && !book && !error)) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="mb-4 flex items-center gap-3">
          <Skeleton className="h-7 w-16 rounded-lg" />
          <Skeleton className="h-4 w-32" />
        </div>
        <div className="flex flex-col gap-6 md:flex-row">
          <Skeleton className="aspect-[3/4] w-48 shrink-0 rounded-lg" />
          <div className="flex w-full flex-col gap-4">
            <Skeleton className="h-7 w-3/4" />
            <div className="flex gap-2">
              <Skeleton className="h-5 w-16 rounded-4xl" />
              <Skeleton className="h-5 w-12 rounded-4xl" />
              <Skeleton className="h-5 w-12 rounded-4xl" />
            </div>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-4 h-8 w-24 rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <StatePanel
          className="mx-auto max-w-xl"
          icon={CloudOffIcon}
          title={error || "教材不存在"}
          description="详情来自智慧教育平台，可能只是这一次没取到。"
          action={
            <div className="flex gap-2">
              <Button onClick={retry}>重试</Button>
              <Link href="/">
                <Button variant="outline">返回首页</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const percent = progress?.total
    ? Math.min(100, Math.round((progress.received / progress.total) * 100))
    : null;

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="mb-4 flex items-center gap-3">
        <Link href="/">
          <Button variant="ghost" size="sm">
            <ArrowLeftIcon data-icon="inline-start" />
            返回
          </Button>
        </Link>
      </div>

      <div className="flex flex-col gap-6 md:flex-row">
        <div className="shrink-0">
          {book.cover_url && !coverFailed ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={coverStatic(book.cover_url, "lg")}
              alt={`${book.title} 封面`}
              className="h-auto w-48 rounded-lg shadow"
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <div className="flex aspect-[3/4] w-48 items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
              暂无封面
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <h1 className="text-2xl font-bold leading-snug">{book.title}</h1>
          <div className="flex flex-wrap gap-2">
            {book.subject && <Badge>{book.subject}</Badge>}
            {book.grade && <Badge variant="secondary">{book.grade}</Badge>}
            {book.volume && <Badge variant="outline">{book.volume}</Badge>}
          </div>
          <dl className="space-y-1 text-sm text-muted-foreground">
            <div className="flex gap-2">
              <dt>出版社</dt>
              <dd className="text-foreground">{book.publisher}</dd>
            </div>
            <div className="flex gap-2">
              <dt>大小</dt>
              <dd className="tabular-nums text-foreground">{formatBytes(book.size)}</dd>
            </div>
          </dl>

          <div className="pt-2">
            {credential ? (
              progress ? (
                <div className="w-full max-w-xs">
                  <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
                    <span>
                      {formatBytes(progress.received)}
                      {progress.total ? ` / ${formatBytes(progress.total)}` : ""}
                    </span>
                    <span>{percent === null ? "接收中…" : `${percent}%`}</span>
                  </div>
                  <div
                    className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent ?? undefined}
                    aria-label="下载进度"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full bg-primary transition-[width] duration-200 ease-craft-out",
                        percent === null && "w-1/3 animate-pulse"
                      )}
                      style={percent === null ? undefined : { width: `${percent}%` }}
                    />
                  </div>
                  <Button variant="ghost" size="sm" className="mt-1.5 px-0" onClick={cancelDownload}>
                    取消下载
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Button onClick={handleDownload}>
                    {downloadError ? "重新下载" : "下载教材"}
                  </Button>
                  {downloadError ? (
                    <p role="alert" className="text-xs text-destructive">
                      {downloadError}
                    </p>
                  ) : null}
                </div>
              )
            ) : (
              <Button
                onClick={() =>
                  router.push(`/login?redirect=${encodeURIComponent(`/books/${id}`)}`)
                }
              >
                登录后下载
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
