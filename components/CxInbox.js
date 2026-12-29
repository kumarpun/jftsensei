"use client";

import { useEffect, useState } from "react";
import { clearMyNotifications, deleteMyNotification, markMyNotificationsRead } from "@/app/actions";
import BuyIcon from "@/components/BuyIcon";
import CxDialog from "@/components/CxDialog";
import CxEmpty from "@/components/CxEmpty";
import MdIcon from "@/components/MdIcon";

const ago = (iso) => {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
};

// Customer inbox. Opening it marks everything read; the unread tint stays until the page is left.
export default function CxInbox({ initial }) {
  const [items, setItems] = useState(initial);
  const [asking, setAsking] = useState(null); // an item, or "all"
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hadUnread] = useState(() => initial.some((n) => !n.is_read));

  useEffect(() => {
    if (hadUnread) markMyNotificationsRead().catch(() => {}); // the badge just stays until the next visit
  }, [hadUnread]);

  const all = asking === "all";
  const close = () => { if (!busy) { setAsking(null); setError(""); } };

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await (all ? clearMyNotifications() : deleteMyNotification(asking.id));
      setItems((list) => (all ? [] : list.filter((n) => n.id !== asking.id)));
      setAsking(null);
    } catch {
      setError("Could not delete. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cx-inbox">
      {items.length > 0 && <button type="button" className="cx-inbox-clear" onClick={() => setAsking("all")}>Clear all</button>}
      {items.map((n) => (
        <article key={n.id} className={`cx-note ${n.is_read ? "" : "unread"} ${n.kind === "approved" ? "" : "bad"}`}>
          <span className="cx-note-ico"><MdIcon name={n.kind === "approved" ? "check" : "cancel"} size={20} /></span>
          <div>
            <b>{n.title}</b>
            {n.body && <p>{n.body}</p>}
            <small suppressHydrationWarning>{ago(n.at)}</small>
          </div>
          <button type="button" aria-label={`Delete notification: ${n.title}`} onClick={() => setAsking(n)}><BuyIcon name="close" size={18} /></button>
        </article>
      ))}
      {items.length === 0 && <CxEmpty icon={<MdIcon name="bell" size={34} />} title="No notifications yet" text="We'll let you know when something new arrives." />}
      {asking && (
        <CxDialog title={all ? "Clear all notifications?" : "Delete notification?"} icon={<MdIcon name="trash" />} onClose={close}>
          <p className="bp-dialog-text">{all ? "This permanently deletes all your notifications and cannot be undone." : "This permanently deletes it and cannot be undone."}</p>
          {error && <p className="bp-error" role="alert">{error}</p>}
          <div className="bp-actions">
            <button type="button" className="bp-btn bp-btn-soft" onClick={close} disabled={busy}>Cancel</button>
            <button type="button" className="bp-btn bp-btn-danger" onClick={remove} disabled={busy} aria-busy={busy}>{busy ? "Deleting…" : all ? "Clear all" : "Delete"}</button>
          </div>
        </CxDialog>
      )}
    </div>
  );
}
