"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Floating bottom tab bar for customers, mirroring the mobile app (Free sets · My Packages · Buy Packages · News).
const ICON = {
  quiz: "M9 9a3 3 0 115 2.2c-.9.6-2 1.2-2 2.8M12 17h.01M4 4h16v16H4z",
  library: "M4 19V5a2 2 0 012-2h3v18H6a2 2 0 01-2-2zM9 3h4v18H9zM15 4l3.5-1 3 17-3.5 1z",
  store: "M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6",
  campaign: "M3 10v4h3l6 4V6L6 10H3zM16 8a5 5 0 010 8M19 5a9 9 0 010 14",
};

const TABS = [
  { href: "/customer", label: "Free sets", icon: "quiz" },
  { href: "/customer/my-packages", label: "My Packages", icon: "library" },
  { href: "/customer/packages", label: "Buy Packages", icon: "store" },
  { href: "/customer/announcements", label: "News", icon: "campaign" },
];

export default function CustomerNav() {
  const pathname = usePathname();
  // The exam screen has its own pinned footer (Previous / Next); the tab bar would sit on top of it.
  if (!pathname.startsWith("/customer") || pathname.startsWith("/customer/test/")) return null;
  return (
    <nav className="cx-nav" aria-label="Sections">
      {TABS.map((t) => {
        const active = t.href === "/customer" ? pathname === "/customer" : pathname.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={`cx-nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
            <span className="cx-nav-ico">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[t.icon]} /></svg>
            </span>
            <span className="cx-nav-label">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
