"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BuyIcon from "@/components/BuyIcon";
import CxDialog from "@/components/CxDialog";
import { TopPage } from "@/components/SetsPage";
import ZoomTools from "@/components/ZoomTools";

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const pad = (n) => String(n).padStart(2, "0");
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:` : "") + `${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
const stay = () => {};

// Google Form inside the site, with a timer and Reload (the mobile app's form_screen.dart).
// The timer counts down from the set's time limit, or up when it has none.
// Leaving always goes to backHref: pages opened inside the form add to the browser history, so "back" would stay in it.
export default function FormViewer({ title, src, link, seconds, backHref }) {
  const router = useRouter();
  const [spent, setSpent] = useState(0);
  const [load, setLoad] = useState({ n: 0, busy: true });
  const [zoom, setZoom] = useState(1);
  const left = Math.max(0, seconds - spent);
  const timeUp = seconds > 0 && left === 0;

  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setSpent(Math.floor((Date.now() - start) / 1000)), 500);
    return () => clearInterval(t);
  }, []);

  const tools = (
    <>
      <ZoomTools zoom={zoom} steps={ZOOMS} onZoom={setZoom} />
      <span className={`sp-timer ${seconds > 0 && left <= 60 ? "low" : ""}`} role="timer">{clock(seconds > 0 ? left : spent)}</span>
      <button type="button" className="sp-back" aria-label="Reload" title="Reload" onClick={() => setLoad((l) => ({ n: l.n + 1, busy: true }))}><BuyIcon name="reload" size={24} /></button>
    </>
  );

  return (
    <TopPage title={title} tools={tools} backHref={backHref} view>
      {load.busy && <div className="sp-progress" role="progressbar" aria-label="Loading form" />}
      <div className="sp-frame" style={{ "--zoom": zoom }}>
        <iframe key={load.n} src={src} title={title} onLoad={() => setLoad((l) => ({ ...l, busy: false }))} />
      </div>
      {/* A form that needs a Google sign-in refuses to show inside another site, and the browser does not tell us. */}
      <p className="sp-frame-note">Form not showing? <a href={link} target="_blank" rel="noopener noreferrer">Open it in a new tab</a></p>
      {timeUp && (
        <CxDialog title="Time's up" icon={<BuyIcon name="timer" size={24} />} onClose={stay}>
          <p className="bp-dialog-text">The time limit for this form has ended.</p>
          <button type="button" autoFocus className="bp-btn bp-btn-buy" onClick={() => router.replace(backHref)}>OK</button>
        </CxDialog>
      )}
    </TopPage>
  );
}
