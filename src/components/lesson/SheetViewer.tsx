"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PlaySampleButton } from "./PlaySampleButton";

type Sheet = { id: string; format: "PDF" | "SVG" | "PNG" | "MUSICXML"; title: string | null };
const ZOOMS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

/**
 * High-contrast sheet music viewer. MusicXML is engraved client-side with
 * OpenSheetMusicDisplay, PDFs are rendered with PDF.js, SVG/PNG are shown as
 * images. Assets are fetched from the authenticated /api/sheet endpoint.
 */
export function SheetViewer({ sheets, zoom, onZoom, allowPrint, tempo, audioId }: { sheets: Sheet[]; tempo: number | null; /** Reference audio, played for pages that are pictures rather than notes. */ audioId?: string; zoom: number; onZoom: (z: number) => void; allowPrint: boolean }) {
  const [active, setActive] = useState(0);
  const sheet = sheets[active];
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const step = (dir: 1 | -1) => {
    const i = ZOOMS.findIndex((z) => z >= zoom - 0.001);
    onZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? 4 : i) + dir))]);
  };
  const fitPage = () => {
    const box = scrollRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    const h = content.scrollHeight / zoom;
    const w = content.scrollWidth / zoom;
    onZoom(Math.max(0.4, Math.min(2, Math.min((box.clientHeight - 24) / h, (box.clientWidth - 24) / w))));
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink/10 px-3 py-2 text-sm dark:border-white/10">
        <div className="flex items-center rounded-full border border-ink/15 dark:border-white/15">
          <button className="px-3 py-1.5" onClick={() => step(-1)} aria-label="Zoom out">−</button>
          <span className="w-14 text-center tabular-nums" aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button className="px-3 py-1.5" onClick={() => step(1)} aria-label="Zoom in">+</button>
        </div>
        <button className="btn-ghost px-3 py-1.5" onClick={() => onZoom(1)}>Fit width</button>
        <button className="btn-ghost px-3 py-1.5" onClick={fitPage}>Fit page</button>
        {sheet?.format === "MUSICXML" ? (
          <PlaySampleButton source={{ kind: "score", url: `/api/sheet/${sheet.id}`, tempo }} name={sheet.title ?? "this page"} />
        ) : audioId ? (
          <PlaySampleButton source={{ kind: "audio", url: `/api/reference/${audioId}` }} name={sheet?.title ?? "this lesson"} />
        ) : null}
        {sheets.length > 1 && (
          <div className="ml-auto flex items-center gap-1">
            <button className="btn-ghost px-3 py-1.5" disabled={active === 0} onClick={() => setActive(active - 1)} aria-label="Previous page">‹</button>
            <span className="tabular-nums">{active + 1} / {sheets.length}</span>
            <button className="btn-ghost px-3 py-1.5" disabled={active === sheets.length - 1} onClick={() => setActive(active + 1)} aria-label="Next page">›</button>
          </div>
        )}
        {allowPrint && <button className="btn-ghost ml-auto px-3 py-1.5" onClick={() => window.print()}>Print</button>}
      </div>
      <div ref={scrollRef} className="sheet-surface relative flex-1 overflow-auto overscroll-contain p-3" style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
        <div ref={contentRef}>
          {!sheet ? (
            <p className="p-10 text-center text-gray-500">No sheet music for this lesson yet.</p>
          ) : sheet.format === "MUSICXML" ? (
            <MusicXmlView id={sheet.id} zoom={zoom} />
          ) : sheet.format === "PDF" ? (
            <PdfView id={sheet.id} zoom={zoom} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/sheet/${sheet.id}`} alt={sheet.title ?? "Sheet music"} style={{ width: `${zoom * 100}%` }} className="mx-auto block max-w-none select-none" draggable={false} />
          )}
        </div>
      </div>
    </div>
  );
}

function MusicXmlView({ id, zoom }: { id: string; zoom: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const osmdRef = useRef<import("opensheetmusicdisplay").OpenSheetMusicDisplay | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ OpenSheetMusicDisplay }, xml] = await Promise.all([
          import("opensheetmusicdisplay"),
          fetch(`/api/sheet/${id}`).then((r) => (r.ok ? r.text() : Promise.reject(new Error("Could not load sheet music")))),
        ]);
        if (cancelled || !ref.current) return;
        ref.current.innerHTML = "";
        const osmd = new OpenSheetMusicDisplay(ref.current, { autoResize: true, drawTitle: true, drawComposer: true, drawPartNames: false, drawingParameters: "default", backend: "svg" });
        await osmd.load(xml);
        osmd.zoom = zoom;
        osmd.render();
        osmdRef.current = osmd;
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const o = osmdRef.current;
    if (o) {
      o.zoom = zoom;
      o.render();
    }
  }, [zoom]);

  if (error) return <p className="p-10 text-center text-red-700">{error}</p>;
  return <div ref={ref} aria-label="Sheet music" className="min-h-64" />;
}

function PdfView({ id, zoom }: { id: string; zoom: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const docRef = useRef<import("pdfjs-dist").PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);

  const render = useCallback(async () => {
    const doc = docRef.current;
    const host = ref.current;
    if (!doc || !host) return;
    host.innerHTML = "";
    const width = host.clientWidth || 800;
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const base = page.getViewport({ scale: 1 });
      const scale = (width / base.width) * zoom;
      const vp = page.getViewport({ scale: scale * (window.devicePixelRatio || 1) });
      const canvas = document.createElement("canvas");
      canvas.width = vp.width;
      canvas.height = vp.height;
      canvas.style.width = `${vp.width / (window.devicePixelRatio || 1)}px`;
      canvas.className = "mx-auto mb-4 block shadow";
      host.appendChild(canvas);
      await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
    }
  }, [zoom]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const data = await fetch(`/api/sheet/${id}`).then((r) => r.arrayBuffer());
        if (cancelled) return;
        docRef.current = await pdfjs.getDocument({ data }).promise;
        await render();
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    render();
  }, [render]);

  if (error) return <p className="p-10 text-center text-red-700">{error}</p>;
  return <div ref={ref} />;
}
