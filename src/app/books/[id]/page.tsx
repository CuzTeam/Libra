"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useApp } from "@/components/app-context";
import { coverStatic, coverFallback } from "@/lib/cover-url";
import { notifyError, notifyInfo, notifySuccess } from "@/lib/notify";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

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

function coverProxy(url: string) {
  if (!url) return "";
  return coverStatic(url, "lg");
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
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetch(`/api/books?id=${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setBook(data[0]);
        } else {
          setError("教材未找到");
        }
      })
      .catch((e: unknown) => {
        notifyError("book", "教材加载失败，请稍后重试", e);
        setError("教材加载失败");
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleDownload() {
    if (!credential) return;
    setDownloading(true);
    notifyInfo("download", "开始下载...");
    try {
      const resp = await fetch(`/api/pdf/${id}`, {
        headers: {
          "x-access-token": credential.access_token,
          "x-mac-key": credential.mac_key,
        },
      });
      if (resp.status === 401 || resp.status === 403) {
        // Token expired: clear cookies/local credential and ask to log in again.
        handleAuthExpired();
        return;
      }
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        notifyError("download", data.error || "下载失败，请稍后重试", `HTTP ${resp.status}`);
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${book?.title || id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      notifySuccess("download", "下载完成");
    } catch (e: unknown) {
      notifyError("download", "下载失败，请稍后重试", e);
    } finally {
      setDownloading(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">{error || "教材不存在"}</p>
        <Link href="/">
          <Button variant="outline" className="mt-4">返回首页</Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-background/95 backdrop-blur px-4 py-3">
        <SidebarTrigger />
        <Link href="/">
          <Button variant="ghost" size="sm">
            <ArrowLeftIcon data-icon="inline-start" />
            返回
          </Button>
        </Link>
        <h1 className="text-sm font-medium truncate">{book.title}</h1>
      </header>

      <div className="p-6">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="shrink-0">
            {book.cover_url ? (
              <img
                src={coverProxy(book.cover_url)}
                alt={book.title}
                className="w-48 h-auto rounded-lg shadow"
                onError={(e) => { e.currentTarget.src = coverFallback(book.cover_url, "lg"); }}
              />
            ) : (
              <div className="w-48 aspect-[3/4] bg-muted rounded-lg flex items-center justify-center text-muted-foreground text-xs">
                暂无封面
              </div>
            )}
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">{book.title}</h2>
            <div className="flex flex-wrap gap-2">
              {book.subject && <Badge>{book.subject}</Badge>}
              {book.grade && <Badge variant="secondary">{book.grade}</Badge>}
              {book.volume && <Badge variant="outline">{book.volume}</Badge>}
            </div>
            <p className="text-muted-foreground">出版社: {book.publisher}</p>
            <p className="text-muted-foreground">大小: {(book.size / 1024 / 1024).toFixed(1)} MB</p>
            <div className="flex gap-3 pt-4">
              {credential ? (
                <Button onClick={handleDownload} disabled={downloading}>
                  {downloading ? "准备中..." : "下载教材"}
                </Button>
              ) : (
                <>
                  <Button
                    onClick={() =>
                      router.push(`/login?redirect=${encodeURIComponent(`/books/${id}`)}`)
                    }
                  >
                    登录后下载
                  </Button>
                  <p className="self-center text-sm text-muted-foreground">
                    请先登录
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
