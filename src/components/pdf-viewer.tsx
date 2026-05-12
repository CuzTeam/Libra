"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";

const PDFJS_CDN = "https://cdn.bootcdn.net/ajax/libs/pdf.js/5.4.149";

interface PdfViewerProps {
  bookId: string;
  credential: { access_token: string; mac_key: string };
  title?: string;
}

let pdfjsLoaded: Promise<unknown> | null = null;

function loadPdfjs(): Promise<unknown> {
  if (pdfjsLoaded) return pdfjsLoaded;
  pdfjsLoaded = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${PDFJS_CDN}/pdf.min.mjs`;
    script.type = "module";
    const mod = document.createElement("script");
    mod.type = "module";
    mod.textContent = `
      import * as pdfjsLib from "${PDFJS_CDN}/pdf.min.mjs";
      pdfjsLib.GlobalWorkerOptions.workerSrc = "${PDFJS_CDN}/pdf.worker.min.mjs";
      window.__pdfjsLib = pdfjsLib;
      window.dispatchEvent(new Event("pdfjsReady"));
    `;
    document.head.appendChild(script);
    script.onload = () => document.head.appendChild(mod);
    script.onerror = reject;
    window.addEventListener("pdfjsReady", () => resolve((window as unknown as Record<string, unknown>).__pdfjsLib), { once: true });
  });
  return pdfjsLoaded;
}

export function PdfViewer({ bookId, credential, title }: PdfViewerProps) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.5);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<unknown>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const pdfjsLib = await loadPdfjs() as Record<string, unknown>;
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
        const getDocument = pdfjsLib.getDocument as (opts: unknown) => { promise: Promise<unknown> };
        const pdf = await getDocument({ data: arrayBuffer }).promise;
        if (cancelled) return;
        pdfDocRef.current = pdf;
        setNumPages((pdf as Record<string, unknown>).numPages as number);
      } catch {
        if (!cancelled) setError("PDF 加载失败");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => { cancelled = true; };
  }, [bookId, credential.access_token, credential.mac_key]);

  const renderPage = useCallback(async (pageNum: number) => {
    const pdf = pdfDocRef.current as Record<string, unknown> | null;
    const canvas = canvasRef.current;
    if (!pdf || !canvas) return;
    const getPage = pdf.getPage as (n: number) => Promise<Record<string, unknown>>;
    const pdfPage = await getPage(pageNum);
    const getViewport = pdfPage.getViewport as (opts: { scale: number }) => { width: number; height: number };
    const viewport = getViewport({ scale });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    const render = pdfPage.render as (opts: unknown) => { promise: Promise<void> };
    await render({ canvasContext: ctx, viewport }).promise;
  }, [scale]);

  useEffect(() => {
    if (numPages > 0) renderPage(page);
  }, [page, numPages, renderPage]);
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

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-center gap-2 py-2 border-b bg-background shrink-0">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          <ChevronLeftIcon data-icon="inline-start" />
        </Button>
        <span className="text-sm tabular-nums">{page} / {numPages}</span>
        <Button variant="outline" size="sm" disabled={page >= numPages} onClick={() => setPage(page + 1)}>
          <ChevronRightIcon data-icon="inline-start" />
        </Button>
        <div className="ml-4 flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setScale((s) => Math.max(0.5, s - 0.25))}>
            <ZoomOutIcon data-icon="inline-start" />
          </Button>
          <span className="text-sm w-12 text-center tabular-nums">{Math.round(scale * 100)}%</span>
          <Button variant="outline" size="sm" onClick={() => setScale((s) => Math.min(3, s + 0.25))}>
            <ZoomInIcon data-icon="inline-start" />
          </Button>
        </div>
      </div>
      <div ref={containerRef} className="flex-1 overflow-auto flex justify-center p-4 bg-muted/30">
        <canvas ref={canvasRef} className="shadow-lg" />
      </div>
    </div>
  );
}
