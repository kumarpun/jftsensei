"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logout } from "@/app/actions";
import CxDialog from "@/components/CxDialog";
import BuyIcon from "@/components/BuyIcon";
import MdIcon from "@/components/MdIcon";
import { currentTheme, setTheme } from "@/lib/theme";

const TABS = ["/customer", "/customer/my-packages", "/customer/packages", "/customer/announcements"];
const TITLES = {
  "/customer/results": "My results",
  "/customer/notifications": "Notifications",
  "/customer/support": "Support",
  "/account/password": "Change password",
  "/delete-account": "Delete account",
  "/privacy": "Privacy policy",
  "/terms": "Terms of use",
};

// Phone header for customers, as in the mobile app: greeting with bell and settings on the tabs, a back bar on every
// other page. The desktop layout uses TopBar instead (customer.css shows one or the other).
export default function CxHeader({ user, unread }) {
  const pathname = usePathname();
  if (pathname.startsWith("/customer/test/")) return null; // the exam has its own bar
  if (!TABS.includes(pathname)) {
    const review = pathname.startsWith("/customer/results/");
    const back = review ? "/customer/results" : ["/privacy", "/terms"].includes(pathname) ? "/customer/support" : "/customer";
    return (
      <header className="cx-head cx-head-back">
        <Link className="cx-head-btn" href={back} aria-label="Back"><BuyIcon name="back" size={24} /></Link>
        <h1>{review ? "My results" : TITLES[pathname] || "JFT Sensei"}</h1>
      </header>
    );
  }
  return (
    <header className="cx-head">
      <span className="cx-head-letter" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
      <div className="cx-head-who">
        <h1><span>Hi, </span>{user.name}</h1>
        <p>{user.email}</p>
      </div>
      <Link className="cx-head-btn" href="/customer/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
        <MdIcon name="bell" size={26} />
        {unread > 0 && <b className="cx-head-badge">{unread > 9 ? "9+" : unread}</b>}
      </Link>
      <SettingsMenu user={user} />
    </header>
  );
}

function SettingsMenu({ user }) {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const close = () => setOpen(false);

  function toggleOpen() {
    if (!open) setDark(currentTheme() === "dark");
    setOpen(!open);
  }

  function toggleTheme() {
    setTheme(dark ? "light" : "dark");
    setDark(!dark);
  }

  const link = (href, icon, label, danger) => (
    <Link href={href} role="menuitem" className={danger ? "menu-danger" : undefined} onClick={close}><MdIcon name={icon} size={22} />{label}</Link>
  );

  return (
    <div className="cx-settings" onKeyDown={(e) => e.key === "Escape" && close()}>
      <button type="button" className="cx-head-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Settings" onClick={toggleOpen}><MdIcon name="settings" size={26} /></button>
      {open && (
        <>
          <div className="setmenu-shade" onClick={close} />
          <div className="setmenu-list" role="menu">
            <div className="cx-menu-who">
              <span aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
              <div><b>{user.name}</b><small>{user.email}</small></div>
            </div>
            <div className="menu-sep" />
            <button type="button" role="menuitemcheckbox" aria-checked={dark} onClick={toggleTheme}>
              <MdIcon name={dark ? "darkMode" : "lightMode"} size={22} />Dark mode<span className={`switch ${dark ? "on" : ""}`} />
            </button>
            {link("/customer/results", "trophy", "My results")}
            {link("/account/password", "lock", "Change password")}
            {link("/customer/support", "support", "Support")}
            <div className="menu-sep" />
            {link("/delete-account", "trash", "Delete account", true)}
            <button type="button" role="menuitem" className="menu-danger" onClick={() => { close(); setLeaving(true); }}><MdIcon name="logout" size={22} />Sign out</button>
          </div>
        </>
      )}
      {leaving && (
        <CxDialog title="Sign out?" icon={<MdIcon name="logout" />} onClose={() => setLeaving(false)}>
          <p className="bp-dialog-text">You will need to sign in again to use the app.</p>
          <form action={logout} className="bp-actions">
            <button type="button" className="bp-btn bp-btn-soft" onClick={() => setLeaving(false)}>Cancel</button>
            <button type="submit" className="bp-btn bp-btn-danger">Sign out</button>
          </form>
        </CxDialog>
      )}
    </div>
  );
}
