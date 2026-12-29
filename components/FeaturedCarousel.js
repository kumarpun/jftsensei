"use client";

import { useEffect, useRef, useState } from "react";

const SLIDE_MS = 5000;

// Featured announcements as banners, as in the mobile app: several slide on their own, a tap opens the full text.
export default function FeaturedCarousel({ items }) {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(null);
  const track = useRef(null);
  const dialog = useRef(null);
  const wide = !items.some((a) => a.src);

  useEffect(() => {
    if (items.length < 2 || open || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(() => {
      const el = track.current;
      el?.scrollTo({ left: ((at + 1) % items.length) * el.clientWidth, behavior: "smooth" });
    }, SLIDE_MS);
    return () => clearTimeout(id);
  }, [at, open, items.length]);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  return (
    <section className="cx-feat" aria-label="Featured announcements">
      <div className="cx-feat-track" ref={track} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {items.map((a) => (
          <div className="cx-feat-slide" key={a.id}>
            <button type="button" className={`cx-feat-card ${wide ? "wide" : ""}`} onClick={() => setOpen(a)}>
              {a.src && <img src={a.src} alt="" loading="lazy" />}
              <span className="cx-feat-text"><b>{a.title}</b>{a.body && <small>{a.body}</small>}</span>
            </button>
          </div>
        ))}
      </div>
      {items.length > 1 && <div className="cx-feat-dots" aria-hidden="true">{items.map((a, i) => <i key={a.id} className={i === at ? "on" : ""} />)}</div>}
      {open && (
        <dialog className="cx-feat-dialog" ref={dialog} aria-label={open.title} onClose={() => setOpen(null)} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
          <div>
            {open.src && <img src={open.src} alt="" />}
            <div className="cx-feat-full"><h2>{open.title}</h2>{open.body && <p>{open.body}</p>}</div>
            <button type="button" className="cx-feat-close" aria-label="Close" onClick={() => dialog.current?.close()}>✕</button>
          </div>
        </dialog>
      )}
    </section>
  );
}
