"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { requestPackage } from "@/app/actions";

// Buy Now button + "Confirm purchase" popup, matching the mobile app (packages_tab.dart _buy).
// On "Yes, buy" the request is created and the WhatsApp payment chat opens in a new tab.
export default function BuyConfirm({ id, category, categories, name, days, price }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const close = () => !busy && (setOpen(false), setError(""));

  async function buy() {
    setBusy(true);
    setError("");
    // Open the tab during the click itself: browsers block window.open after an await.
    const tab = window.open("", "_blank");
    try {
      const res = await requestPackage({ id, category });
      if (res?.error) throw new Error(res.error);
      if (res.status === "pending" && res.whatsappUrl) {
        if (tab) {
          tab.opener = null;
          tab.location.href = res.whatsappUrl;
        } else window.location.href = res.whatsappUrl; // popup blocked: fall back to this tab
      } else tab?.close();
      setOpen(false);
      if (res.status === "active") router.push("/customer/my-packages");
      else router.refresh();
    } catch (e) {
      tab?.close();
      setError(e?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="pkg-btn" onClick={() => setOpen(true)}>Buy Now</button>
      {open && createPortal(
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="buy-title" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div className="buy-modal">
            <div className="buy-icon" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
            </div>
            <h2 id="buy-title">Confirm purchase</h2>
            <dl className="buy-rows">
              {categories && <><dt>Category</dt><dd>{categories}</dd></>}
              <dt>Package</dt><dd>{name} · {days} {days === 1 ? "day" : "days"}</dd>
              <dt>Price</dt><dd className="strong">रु {price}</dd>
            </dl>
            <p className="buy-note">💬 You will finish the payment on WhatsApp.</p>
            {error && <p className="buy-error" role="alert">{error}</p>}
            <div className="buy-actions">
              <button type="button" className="buy-no" onClick={close} disabled={busy}>No</button>
              <button type="button" className="buy-yes" onClick={buy} disabled={busy} aria-busy={busy} autoFocus>{busy ? "Requesting…" : "Yes, buy"}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
