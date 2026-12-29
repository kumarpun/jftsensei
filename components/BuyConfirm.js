"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { requestPackage } from "@/app/actions";
import CxDialog from "@/components/CxDialog";
import BuyIcon from "@/components/BuyIcon";

// Buy Now button + "Confirm purchase" popup, matching the mobile app (packages_tab.dart _buy).
// `title` is the card's heading; `note` is the package name when the package spans several categories.
// On "Yes, buy" the request is created and the WhatsApp payment chat opens in a new tab.
export default function BuyConfirm({ id, category, title, note, days, price }) {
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
      <button type="button" className="bp-btn bp-btn-buy" onClick={() => setOpen(true)}><BuyIcon name="cart" size={20} />Buy Now</button>
      {open && (
        <CxDialog title="Confirm purchase" icon={<BuyIcon name="cart" size={24} />} onClose={close}>
          <h3 className="bp-dialog-title">{title}</h3>
          {note && <p className="bp-dialog-sub">{note}</p>}
          <dl className="bp-facts-box">
            <div><dt>Duration</dt><dd>{days} {days === 1 ? "day" : "days"}</dd></div>
            <div><dt>Price</dt><dd>रु {price}</dd></div>
          </dl>
          <p className="bp-dialog-note"><BuyIcon name="chat" size={16} />You will finish the payment on WhatsApp.</p>
          {error && <p className="bp-error" role="alert">{error}</p>}
          <div className="bp-actions">
            <button type="button" className="bp-btn bp-btn-soft" onClick={close} disabled={busy}>No</button>
            <button type="button" className="bp-btn bp-btn-buy" onClick={buy} disabled={busy} aria-busy={busy} autoFocus>{busy ? "Requesting…" : "Yes, buy"}</button>
          </div>
        </CxDialog>
      )}
    </>
  );
}
