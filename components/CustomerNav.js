"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import MdIcon from "@/components/MdIcon";

// Tab bar for customers, mirroring the mobile app: floating at the bottom on phones, a side nav on desktop.
const TABS = [
  { href: "/customer", label: "Free sets", icon: "folder", on: "folderOn" },
  { href: "/customer/my-packages", label: "My Packages", icon: "library", on: "libraryOn" },
  { href: "/customer/packages", label: "Buy Packages", icon: "store", on: "store" },
  { href: "/customer/announcements", label: "News", icon: "campaign", on: "campaignOn" },
];

export default function CustomerNav() {
  const pathname = usePathname();
  // The exam screen has its own pinned footer (Previous / Next); the tab bar would sit on top of it.
  if (!pathname.startsWith("/customer") || pathname.startsWith("/customer/test/")) return null;
  // Pages opened from a tab or the menu (results, notifications…) have a back bar on phones instead of the tabs.
  const sub = !TABS.some((t) => t.href === pathname);
  return (
    <nav className={`cx-nav ${sub ? "cx-nav-sub" : ""}`} aria-label="Sections">
      {TABS.map((t) => {
        const active = t.href === "/customer" ? pathname === "/customer" : pathname.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={`cx-nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
            <span className="cx-nav-ico"><MdIcon name={active ? t.on : t.icon} size={22} /></span>
            <span className="cx-nav-label">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
