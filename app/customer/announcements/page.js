import { query } from "@/lib/db";
import AnnouncementCard from "@/components/AnnouncementCard";
import CxEmpty from "@/components/CxEmpty";
import MdIcon from "@/components/MdIcon";

export default async function CustomerAnnouncements() {
  const items = await query("SELECT id, title, body, has_image, image_url, featured, created_at, 1 AS secs_left FROM announcements WHERE visible = 1 ORDER BY featured DESC, id DESC LIMIT 50");
  return (
    <>
      <div className="page-head cx-tab-head">
        <div>
          <h1>New announcement</h1>
          <p className="muted">Status updates from the team — each stays up for 24 hours.</p>
        </div>
      </div>
      <div className="stack">
        {/* As in the app, phones show featured ones only as banners on Free sets. */}
        {items.map((a) => (a.featured ? <div key={a.id} className="cx-desk"><AnnouncementCard a={a} /></div> : <AnnouncementCard key={a.id} a={a} />))}
        {items.length === 0 && <div className="card empty cx-desk">No active announcements.</div>}
        {items.every((a) => a.featured) && (
          <div className="cx-mob"><CxEmpty icon={<MdIcon name="campaign" size={34} />} title="No news yet" text="Announcements from JFT Sensei will appear here." /></div>
        )}
      </div>
    </>
  );
}
