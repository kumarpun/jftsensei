"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import BuyIcon from "@/components/BuyIcon";
import MdIcon from "@/components/MdIcon";
import { backTo } from "@/lib/back";

// Tab bar for customers, mirroring the mobile app: floating at the bottom on phones, a side nav on desktop.
const TABS = [
  { href: "/customer", label: "Free sets", icon: "folder", on: "folderOn" },
  { href: "/customer/my-packages", label: "My Packages", icon: "library", on: "libraryOn" },
  { href: "/customer/packages", label: "Buy Packages", icon: "store", on: "store" },
  { href: "/customer/announcements", label: "News", icon: "campaign", on: "campaignOn" },
];

// `buy` is the admin's "Prices & Buy Now" switch: when off, the packages tab is named as in the mobile app.
export default function CustomerNav({ buy }) {
  const pathname = usePathname();
  const from = useSearchParams().get("from");
  // The exam screen has its own pinned footer (Previous / Next); the tab bar would sit on top of it.
  if (!pathname.startsWith("/customer") || pathname.startsWith("/customer/test/")) return null;
  // Pages opened from a tab or the menu (results, notifications…) have a back bar on phones instead of the tabs.
  const sub = !TABS.some((t) => t.href === pathname);
  // A form or PDF belongs to the tab it was opened from.
  const here = /^\/customer\/(form|pdf)\//.test(pathname) ? backTo(from).split("?")[0] : pathname;
  return (
    <nav className={`cx-nav ${sub ? "cx-nav-sub" : ""}`} aria-label="Sections">
      {TABS.map((t) => {
        const plain = !buy && t.icon === "store";
        const active = t.href === "/customer" ? here === "/customer" : here.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={`cx-nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
            <span className="cx-nav-ico">{plain ? <BuyIcon name="book" size={22} /> : <MdIcon name={active ? t.on : t.icon} size={22} />}</span>
            <span className="cx-nav-label">{plain ? "Packages" : t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
