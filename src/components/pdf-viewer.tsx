"use client";

import { useState, useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";

interface PdfViewerProps {
  bookId: string;
  credential: { access_token: string; mac_key: string };
  title?: string;
}

export function PdfViewer({ bookId, credential, title }: PdfViewerProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;

    async function loadPdf() {
      try {
        const resp = await fetch(`/api/pdf/${bookId}`, {
          headers: {
            "x-access-token": credential.access_token,
            "x-mac-key": credential.mac_key,
          },
        });
        if (!resp.ok) {
          const data = await resp.json().catch(() => ({}));
          setError(data.error || `加载失败 (${resp.status})`);
          return;
        }
        const blob = await resp.blob();
        if (!cancelled) {
          url = URL.createObjectURL(blob);
          setBlobUrl(url);
        }
      } catch {
        if (!cancelled) setError("网络错误");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPdf();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [bookId, credential.access_token, credential.mac_key]);

  if (loading) {
    return <Skeleton className="w-full h-full rounded-lg" />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-red-500">
        {error}
      </div>
    );
  }

  if (!blobUrl) return null;

  return (
    <iframe
      src={blobUrl}
      title={title || "PDF Viewer"}
      className="w-full h-full border-0 rounded-lg"
      allowFullScreen
    />
  );
}
