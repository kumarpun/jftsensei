import CxInbox from "@/components/CxInbox";
import { listNotifications } from "@/lib/notifications";
import { requireRole } from "@/lib/session";

export default async function CustomerNotifications() {
  const user = await requireRole("customer");
  const items = await listNotifications("user", user.id);
  return (
    <>
      <div className="page-head cx-tab-head"><h1>Notifications</h1></div>
      <CxInbox initial={items.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, is_read: Boolean(n.is_read), at: new Date(n.created_at).toISOString() }))} />
    </>
  );
}
