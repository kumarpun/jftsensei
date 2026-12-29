import Link from "next/link";
import BuyIcon from "@/components/BuyIcon";
import MdIcon from "@/components/MdIcon";
import { WHATSAPP_NUMBER } from "@/lib/customer";
import { requireRole } from "@/lib/session";

export default async function Support() {
  const user = await requireRole("customer");
  const wa = (text) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`${text}\n\nAccount: ${user.name} (${user.email})`)}`;
  return (
    <>
      <div className="page-head cx-tab-head"><h1>Support</h1></div>
      <div className="cx-support">
        <Tile href={wa("Problem report (JFT Sensei app):\n\n[Describe the problem here]")} external icon="bug" title="Report a problem" sub="Tell us what went wrong" />
        <Tile href={wa("Hello, I need help with JFT Sensei.")} external icon="chat" title="Contact us" sub="Chat with us on WhatsApp" />
        <Tile href="/privacy" icon="privacy" title="Privacy policy" sub="How we handle your data" />
        <Tile href="/terms" icon="terms" title="Terms of use" sub="Rules for using the app" />
      </div>
    </>
  );
}

function Tile({ href, external, icon, title, sub }) {
  const inner = (
    <>
      <span className="sp-circle"><MdIcon name={icon} size={22} /></span>
      <span className="sp-tile-text"><b>{title}</b><small>{sub}</small></span>
      <BuyIcon name="chevron" size={22} />
    </>
  );
  return external
    ? <a className="sp-tile" href={href} target="_blank" rel="noopener noreferrer">{inner}</a>
    : <Link className="sp-tile" href={href}>{inner}</Link>;
}
