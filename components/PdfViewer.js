"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { TopPage } from "@/components/SetsPage";
import BuyIcon from "@/components/BuyIcon";
import ZoomTools from "@/components/ZoomTools";

const MAX_PIXELS = 8e6; // per page; phones show very large canvases as blank
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

// Opens the PDF with pdf.js. Its character maps, fonts and image decoders are served from
// public/pdfjs (Japanese PDFs need them), which scripts/copy-pdfjs.mjs fills before every dev start and build.
async function openPdf(id) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const files = `${location.origin}/pdfjs`;
  return pdfjs.getDocument({
    url: `${location.origin}/pdf/${id}?stream=1`,
    cMapUrl: `${files}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${files}/standard_fonts/`,
    wasmUrl: `${files}/wasm/`,
  });
}

// PDF inside the site: pages in one full-width column with a page counter (the mobile app's pdf_screen.dart).
// A double tap zooms in on that spot, another one goes back to the full width.
// Desktops also get zoom buttons in the header.
export default function PdfViewer({ id, title, backHref }) {
  const [attempt, setAttempt] = useState(0);
  const [pages, setPages] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    let task;
    (async () => {
      try {
        task = await openPdf(id);
        if (gone) return task.destroy();
        const doc = await task.promise;
        const all = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
        if (!gone) setPages(all);
      } catch (e) {
        if (gone) return;
        console.error("PDF failed to open", e);
        setFailed(true);
      }
    })();
    return () => {
      gone = true;
      task?.destroy();
    };
  }, [id, attempt]);

  function retry() {
    setFailed(false);
    setAttempt((n) => n + 1);
  }

  if (pages && !failed) return <Pages pages={pages} title={title} backHref={backHref} />;
  return (
    <TopPage title={title} backHref={backHref} view>
      {failed ? (
        <div className="sp-state" role="alert">
          <BuyIcon name="cloudOff" size={48} />
          <p>Could not open this PDF.</p>
          <button type="button" className="btn" onClick={retry}>Retry</button>
        </div>
      ) : <div className="sp-state"><span className="sp-spinner" role="status" aria-label="Loading PDF" /></div>}
    </TopPage>
  );
}

function Pages({ pages, title, backHref }) {
  const box = useRef(null);
  const tap = useRef({ t: 0, x: 0, y: 0 });
  const target = useRef(null); // scroll position to take once the zoomed layout is in place
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [current, setCurrent] = useState(1);

  useEffect(() => {
    const watch = new ResizeObserver(() => setWidth(box.current?.clientWidth || 0));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (target.current) box.current.scrollTo(target.current);
    target.current = null;
  }, [zoom]);

  // Zooms while keeping the spot at x, y of the view in place. Below 100% the pages are centred.
  function zoomTo(next, x = box.current.clientWidth / 2, y = box.current.clientHeight / 2) {
    const el = box.current;
    const gap = (z) => (el.clientWidth * Math.max(0, 1 - z)) / 2;
    target.current = {
      left: (el.scrollLeft + x - gap(zoom)) * (next / zoom) + gap(next) - x,
      top: (el.scrollTop + y) * (next / zoom) - y,
    };
    setZoom(next);
  }

  // Two quick taps at one spot. "dblclick" is not sent for touches on every phone.
  function onClick(e) {
    const last = tap.current;
    tap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    if (e.timeStamp - last.t > 350 || Math.hypot(e.clientX - last.x, e.clientY - last.y) > 40) return;
    tap.current.t = 0;
    const r = box.current.getBoundingClientRect();
    zoomTo(zoom > 1 ? 1 : 2, e.clientX - r.left, e.clientY - r.top);
  }

  // The page across the middle of the screen.
  function onScroll() {
    const el = box.current;
    const middle = el.scrollTop + el.clientHeight / 2;
    const i = [...el.firstElementChild.children].findLastIndex((p) => p.offsetTop <= middle);
    setCurrent(Math.max(0, i) + 1);
  }

  return (
    <TopPage title={title} tools={<ZoomTools zoom={zoom} steps={ZOOMS} onZoom={zoomTo} />} backHref={backHref} view>
      <div className="pdf-scroll" ref={box} tabIndex={0} role="group" aria-label="PDF pages" onClick={onClick} onScroll={onScroll}>
        <div className="pdf-pages" style={{ width: `${zoom * 100}%` }}>
          {pages.map((p) => <Page key={p.pageNumber} page={p} total={pages.length} width={width * zoom} box={box} />)}
        </div>
      </div>
      <span className="pdf-count" aria-live="polite">{current} / {pages.length}</span>
    </TopPage>
  );
}

// Draws its page only while it is near the screen, so long PDFs do not fill the phone's memory.
function Page({ page, total, width, box }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  const size = page.getViewport({ scale: 1 });

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: box.current, rootMargin: "100% 0px" });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [box]);

  const draw = useCallback(() => {
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min((width * Math.min(window.devicePixelRatio || 1, 3)) / base.width, Math.sqrt(MAX_PIXELS / (base.width * base.height)));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const task = page.render({ canvas, viewport });
    // The previous drawing stays (stretched) until the sharper one is ready.
    task.promise.then(() => ref.current?.replaceChildren(canvas), (e) => {
      if (e?.name !== "RenderingCancelledException") console.error("PDF page failed to draw", e);
    });
    return task;
  }, [page, width]);

  useEffect(() => {
    if (!near) return ref.current.replaceChildren();
    if (!width) return;
    const task = draw();
    return () => task.cancel();
  }, [near, width, draw]);

  return <div className="pdf-page" ref={ref} role="img" aria-label={`Page ${page.pageNumber} of ${total}`} style={{ aspectRatio: `${size.width} / ${size.height}` }} />;
}
