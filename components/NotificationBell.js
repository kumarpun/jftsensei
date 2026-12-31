"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { markAdminNotificationRead, markAdminNotificationsRead } from "@/app/actions";
import { notificationHref } from "@/lib/notificationLinks";

const ICON = { request: "🛒", resend: "🔁" };

const ago = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
};

// Bell with a pop-up of recent notifications; each item opens the page for its kind.
export default function NotificationBell({ unread = 0, items = [] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [toast, setToast] = useState(null);
  const lastId = useRef(items[0]?.id ?? 0);

  // A notification newer than the last one seen pops up as a toast.
  useEffect(() => {
    const fresh = items.find((n) => n.id > lastId.current && !n.is_read);
    lastId.current = Math.max(lastId.current, items[0]?.id ?? 0);
    if (!fresh) return;
    setToast(fresh);
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [items]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Pick up new notifications without a manual reload. The whole page is only refreshed when something changed.
  const latestId = items[0]?.id ?? 0;
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const res = await fetch("/api/admin/notifications").catch(() => null);
      if (res?.status === 401) return router.refresh(); // signed out: goes to the login page
      const now = res?.ok ? await res.json().catch(() => null) : null;
      if (now && (now.latestId !== latestId || now.unread !== unread)) router.refresh();
    }, 30000);
    return () => clearInterval(t);
  }, [router, latestId, unread]);

  const go = (n) => {
    setOpen(false);
    if (!n.is_read) markAdminNotificationRead(n.id);
  };

  return (
    <div className="notif">
      <button type="button" className="bell" aria-haspopup="dialog" aria-expanded={open} aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"} title="Notifications" onClick={() => setOpen((o) => !o)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 16v-5a6 6 0 10-12 0v5l-2 2h16l-2-2zM10 21h4" /></svg>
        {unread > 0 && <span className="bell-badge">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {toast && !open && (
        <Link href={notificationHref(toast.kind, "admin")} className="notif-toast" role="status" aria-live="polite" onClick={() => { setToast(null); markAdminNotificationRead(toast.id); }}>
          <span className="notif-ico" aria-hidden="true">{ICON[toast.kind] || "🔔"}</span>
          <span className="notif-txt"><strong>{toast.title}</strong>{toast.body && <span>{toast.body}</span>}</span>
        </Link>
      )}
      {open && (
        <>
          <div className="setmenu-shade" onClick={() => setOpen(false)} />
          <div className="notif-pop" role="dialog" aria-label="Notifications">
            <div className="notif-head">
              <strong>Notifications</strong>
              {unread > 0 && <button type="button" className="notif-link" onClick={() => markAdminNotificationsRead()}>Mark all read</button>}
            </div>
            <div className="notif-list">
              {items.length === 0 && <p className="muted notif-empty">No notifications yet.</p>}
              {items.map((n) => (
                <Link key={n.id} href={notificationHref(n.kind, "admin")} className={`notif-item${n.is_read ? "" : " unread"}`} onClick={() => go(n)}>
                  <span className="notif-ico" aria-hidden="true">{ICON[n.kind] || "🔔"}</span>
                  <span className="notif-txt">
                    <strong>{n.title}</strong>
                    {n.body && <span>{n.body}</span>}
                    <small>{ago(n.at)}</small>
                  </span>
                  {!n.is_read && <span className="notif-dot" aria-label="Unread" />}
                </Link>
              ))}
            </div>
            <Link href="/admin/notifications" className="notif-all" onClick={() => setOpen(false)}>View all notifications</Link>
          </div>
        </>
      )}
    </div>
  );
}
