"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { cancelPackageRequest } from "@/app/actions";
import BuyConfirm from "@/components/BuyConfirm";
import BuyIcon from "@/components/BuyIcon";
import CxDialog from "@/components/CxDialog";

const count = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

// Plan tile label: whole months, else whole weeks, else days (as in the app); a plan without a length shows its name.
const planLabel = (v) => {
  const d = Number(v.days);
  if (!(d > 0)) return v.name;
  if (d % 30 === 0) return count(d / 30, "month");
  if (d % 7 === 0) return count(d / 7, "week");
  return count(d, "day");
};
const perRow = (n) => (n === 4 ? 2 : Math.min(n, 3));

// One package on the Buy Packages page, designed like the mobile app's card (packages_tab.dart).
// `variants` are the plans it is sold in (linked categories); a normal package has exactly one. Each variant:
// { key, id | category, name, note, days, price, oldPrice, setCount, pending, purchaseId }
// `buy` is the admin's "Prices & Buy Now" switch: when off, variants carry no prices and sets are requested instead.
// purchaseId is set only when the pending request is a single purchase that can be cancelled.
export default function BuyCard({ heading, find, variants, buy }) {
  // The chosen plan is kept in the address, so it is still chosen after coming back from the sets page.
  const [sel, setSel] = useState(useSearchParams().get("plan"));
  const choose = (key) => {
    setSel(key);
    window.history.replaceState(null, "", `?plan=${key}`);
  };
  // After "Yes, buy": a success toast, then the WhatsApp chat. Kept here because BuyConfirm goes away once the request is pending.
  const [sent, setSent] = useState(false);
  const [chat, setChat] = useState(null); // WhatsApp link, for the popup shown when WhatsApp may not have opened
  function onSent(url) {
    setSent(true);
    // Long enough to read the toast, short enough that browsers still count the click and allow the new tab.
    setTimeout(() => {
      setSent(false);
      if (window.matchMedia("(pointer: coarse)").matches) {
        // Phones: the app's own address, so this page stays where it is (a new tab would be left behind blank).
        // https://wa.me/<number>?text= -> whatsapp://send?phone=<number>&text=
        setChat(url);
        window.location.href = url.replace("?text=", "&text=").replace("https://wa.me/", "whatsapp://send?phone=");
        return;
      }
      const tab = window.open(url, "_blank");
      if (tab) tab.opener = null;
      else setChat(url); // new tab blocked
    }, 1200);
  }
  const planId = useId();
  // Without prices, plans of the same length are told apart by their names.
  const tile = (x) => (!buy && variants.some((y) => y !== x && planLabel(y) === planLabel(x)) ? x.name : planLabel(x));
  const v = variants.find((x) => x.key === sel) ?? variants[0];

  return (
    <article className="bp-card" data-cat={heading} data-find={find}>
      <header className="bp-band">
        <span className="bp-disc"><BuyIcon name="book" size={26} /></span>
        <div>
          <h2>{heading}</h2>
          {v.note && <p className="bp-note">{v.note}</p>}
          <p className="bp-facts">
            <span><BuyIcon name="layers" size={17} />{count(v.setCount, "set")}</span>
            <span><BuyIcon name="timer" size={17} />{count(v.days, "day")}</span>
          </p>
        </div>
      </header>
      <div className="bp-body">
        {variants.length > 1 && (
          <div>
            <h3 className="bp-plan-title" id={planId}>Choose plan</h3>
            <div className="bp-plans" role="group" aria-labelledby={planId} style={{ "--per-row": perRow(variants.length) }}>
              {variants.map((x) => (
                <button key={x.key} type="button" className="bp-plan" aria-pressed={x === v} onClick={() => choose(x.key)}>
                  <span>{tile(x)}</span>
                  {buy && <b>रु {x.price}</b>}
                </button>
              ))}
            </div>
          </div>
        )}
        {buy && (
          <div className="bp-price">
            <b>रु {v.price}</b>
            {v.oldPrice != null && <s>रु {v.oldPrice}</s>}
            {v.pending && <span className="bp-requested"><BuyIcon name="clock" size={16} />Requested</span>}
          </div>
        )}
        {!buy && v.pending && <p className="bp-dialog-note" role="status"><BuyIcon name="clock" size={16} />Request sent, waiting for approval</p>}
        {/* keyed by plan so an open popup or error never carries over to another plan */}
        <div className="bp-actions" key={v.key}>
          <Link className="bp-btn bp-btn-soft" href={`/customer/packages?sets=${v.key}`}>View sets<BuyIcon name="chevron" size={16} /></Link>
          {!v.pending && <BuyConfirm id={v.id} category={v.category} title={heading} note={v.note} days={v.days} price={v.price} buy={buy} onSent={onSent} />}
          {v.pending && v.purchaseId && <CancelRequest id={v.purchaseId} name={v.note || heading} />}
          {v.pending && !v.purchaseId && <button type="button" className="bp-btn bp-btn-soft" disabled>Requested</button>}
        </div>
      </div>
      {sent && <div className="toast ok" role="status"><span className="toast-icon">✓</span>Request sent. Opening WhatsApp…</div>}
      {chat && (
        <CxDialog title="Request sent" icon={<BuyIcon name="chat" size={24} />} onClose={() => setChat(null)}>
          <p className="bp-dialog-text" style={{ textAlign: "center" }}>Finish the payment on WhatsApp. If it did not open, tap Open WhatsApp.</p>
          <div className="bp-actions">
            <button type="button" className="bp-btn bp-btn-soft" onClick={() => setChat(null)}>Close</button>
            <a className="bp-btn bp-btn-buy" href={chat}>Open WhatsApp</a>
          </div>
        </CxDialog>
      )}
    </article>
  );
}

// "Cancel request" button + confirmation for a pending purchase.
function CancelRequest({ id, name }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const close = () => !busy && (setOpen(false), setError(""));

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      const res = await cancelPackageRequest(id);
      if (res?.error) throw new Error(res.error);
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="bp-btn bp-btn-danger" onClick={() => setOpen(true)}><BuyIcon name="close" size={17} />Cancel request</button>
      {open && (
        <CxDialog title="Cancel request?" icon={<BuyIcon name="clock" size={24} />} onClose={close}>
          <p className="bp-dialog-text">Your request for <b>{name}</b> will be withdrawn.</p>
          {error && <p className="bp-error" role="alert">{error}</p>}
          <div className="bp-actions">
            <button type="button" className="bp-btn bp-btn-soft" onClick={close} disabled={busy} autoFocus>Keep</button>
            <button type="button" className="bp-btn bp-btn-danger" onClick={cancel} disabled={busy} aria-busy={busy}>{busy ? "Cancelling…" : "Cancel request"}</button>
          </div>
        </CxDialog>
      )}
    </>
  );
}
