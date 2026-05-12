"use client";

import { useState, useEffect, useRef } from "react";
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
let pdfjsLoaded: Promise<{ pdfjsLib: any; pdfjsViewer: any }> | null = null;

function loadPdfjs() {
  if (pdfjsLoaded) return pdfjsLoaded;
  const dynamicImport = new Function("url", "return import(url)");
  pdfjsLoaded = (async () => {
    const [pdfjsLib, workerText] = await Promise.all([
      dynamicImport(`${PDFJS_CDN}/pdf.min.mjs`),
      fetch(`${PDFJS_CDN}/pdf.worker.min.mjs`).then((r) => r.text()),
    ]);
    // pdf_viewer.mjs reads from globalThis.pdfjsLib
    (globalThis as Record<string, unknown>).pdfjsLib = pdfjsLib;
    const pdfjsViewer = await dynamicImport(`${PDFJS_CDN}/pdf_viewer.mjs`);

    const workerBlob = new Blob([workerText], { type: "application/javascript" });
    pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(workerBlob);

    if (!document.getElementById("pdfjs-viewer-css")) {
      const link = document.createElement("link");
      link.id = "pdfjs-viewer-css";
      link.rel = "stylesheet";
      link.href = `${PDFJS_CDN}/pdf_viewer.min.css`;
      document.head.appendChild(link);
    }

    return { pdfjsLib, pdfjsViewer };
  })();
  return pdfjsLoaded;
}

export function PdfViewer({ bookId, credential }: PdfViewerProps) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const viewerRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const { pdfjsLib, pdfjsViewer } = await loadPdfjs();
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

        const container = containerRef.current;
        if (!container) return;

        const eventBus = new pdfjsViewer.EventBus();
        const linkService = new pdfjsViewer.PDFLinkService({ eventBus });
        const viewer = new pdfjsViewer.PDFViewer({
          container,
          eventBus,
          linkService,
        });
        linkService.setViewer(viewer);
        viewerRef.current = viewer;

        eventBus.on("pagechanging", (evt: { pageNumber: number }) => {
          setCurrentPage(evt.pageNumber);
        });

        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        if (cancelled) return;

        setNumPages(pdf.numPages);
        viewer.setDocument(pdf);
        linkService.setDocument(pdf);
      } catch (e) {
        if (!cancelled) setError(`PDF 加载失败: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => { cancelled = true; };
  }, [bookId, credential.access_token, credential.mac_key]);

  function zoomIn() {
    const v = viewerRef.current;
    if (v) v.currentScaleValue = (parseFloat(v.currentScaleValue) || v.currentScale) * 1.25;
  }

  function zoomOut() {
    const v = viewerRef.current;
    if (v) v.currentScaleValue = (parseFloat(v.currentScaleValue) || v.currentScale) / 1.25;
  }

  function zoomReset() {
    const v = viewerRef.current;
    if (v) v.currentScaleValue = "page-width";
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-red-500">
        {error}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full relative">
      <div className="flex items-center justify-center gap-2 py-2 border-b bg-background shrink-0">
        <span className="text-sm tabular-nums">
          {loading ? "加载中..." : `${currentPage} / ${numPages}`}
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
        </div>
      </div>
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-muted/30"
        style={{ position: "absolute", top: "49px", left: 0, right: 0, bottom: 0 }}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Skeleton className="w-full h-full rounded-lg" />
          </div>
        )}
        <div className="pdfViewer" />
      </div>
    </div>
  );
}
