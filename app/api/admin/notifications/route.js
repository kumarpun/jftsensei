import { route, json } from "@/lib/api";
import { listNotifications, unreadCount } from "@/lib/notifications";

// Polled by the admin bell: a cheap check for whether the page needs a refresh.
export const GET = route(async () => {
  const [unread, latest] = await Promise.all([unreadCount("admin", null), listNotifications("admin", null, 1)]);
  return json({ unread, latestId: latest[0]?.id ?? 0 });
}, { role: "admin" });
