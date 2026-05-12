"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ZoomInIcon, ZoomOutIcon, RotateCcwIcon } from "lucide-react";

const PDFJS_CDN = "https://cdn.bootcdn.net/ajax/libs/pdf.js/5.4.149";

interface PdfViewerProps {
  bookId: string;
  credential: { access_token: string; mac_key: string };
  title?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pdfjsLoaded: Promise<any> | null = null;

function loadPdfjs() {
  if (pdfjsLoaded) return pdfjsLoaded;
  const dynamicImport = new Function("url", "return import(url)");
  pdfjsLoaded = (async () => {
    const [pdfjsLib, workerText] = await Promise.all([
      dynamicImport(`${PDFJS_CDN}/pdf.min.mjs`),
      fetch(`${PDFJS_CDN}/pdf.worker.min.mjs`).then((r) => r.text()),
    ]);
    const workerBlob = new Blob([workerText], { type: "application/javascript" });
    pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(workerBlob);
    return pdfjsLib;
  })();
  return pdfjsLoaded;
}

export function PdfViewer({ bookId, credential }: PdfViewerProps) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState<string[]>([]);
  const [scale, setScale] = useState(1);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const renderAllPages = useCallback(async (renderScale: number) => {
    const pdf = pdfRef.current;
    if (!pdf) return;
    const urls: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: renderScale * 2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d")!;
      await page.render({ canvasContext: ctx, viewport }).promise;
      urls.push(canvas.toDataURL("image/webp", 0.85));
    }
    setPages(urls);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const pdfjsLib = await loadPdfjs();
        const resp = await fetch(`/api/pdf/${bookId}`, {
          headers: {
            "x-access-token": credential.access_token,
            "x-mac-key": credential.mac_key,
          },
        });
        if (!resp.ok) {
          const data = await resp.json().catch(() => ({}));
          setError((data as Record<string, string>).error || `加载失败 (${resp.status})`);
          return;
        }
        const arrayBuffer = await resp.arrayBuffer();
        if (cancelled) return;
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        await renderAllPages(1);
      } catch (e) {
        if (!cancelled) setError(`PDF 加载失败: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => { cancelled = true; };
  }, [bookId, credential.access_token, credential.mac_key, renderAllPages]);

  function zoomIn() {
    const s = Math.min(3, scale * 1.25);
    setScale(s);
    renderAllPages(s);
  }

  function zoomOut() {
    const s = Math.max(0.5, scale / 1.25);
    setScale(s);
    renderAllPages(s);
  }

  function zoomReset() {
    setScale(1);
    renderAllPages(1);
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-red-500">
        {error}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-center gap-2 py-2 border-b bg-background shrink-0">
        <span className="text-sm tabular-nums">
          {loading ? "加载中..." : `${pages.length} 页`}
        </span>
        <div className="ml-4 flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={zoomOut} disabled={loading}>
            <ZoomOutIcon data-icon="inline-start" />
          </Button>
          <Button variant="outline" size="sm" onClick={zoomReset} disabled={loading}>
            <RotateCcwIcon data-icon="inline-start" />
          </Button>
          <Button variant="outline" size="sm" onClick={zoomIn} disabled={loading}>
            <ZoomInIcon data-icon="inline-start" />
          </Button>
          <span className="text-sm tabular-nums ml-2">{Math.round(scale * 100)}%</span>
        </div>
      </div>
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-muted/30"
        style={{ touchAction: "pan-x pan-y pinch-zoom" }}
      >
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Skeleton className="w-3/4 h-3/4 rounded-lg" />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 p-2">
            {pages.map((url, i) => (
              <img
                key={i}
                src={url}
                alt={`Page ${i + 1}`}
                className="w-full max-w-4xl shadow-sm"
                draggable={false}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
