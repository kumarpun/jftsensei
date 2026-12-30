import { queryOne } from "@/lib/db";
import { getUser } from "@/lib/session";
import { ensurePassages } from "@/lib/passages";

// Image of a shared passage.
export async function GET(_req, { params }) {
  if (!(await getUser())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  await ensurePassages();
  const p = await queryOne("SELECT image_url, mime, data FROM passages WHERE id = ? AND has_image = 1", [Number(id)]);
  if (p?.image_url) return new Response(null, { status: 302, headers: { Location: p.image_url, "Cache-Control": "no-store" } });
  if (!p?.data) return new Response("Not found", { status: 404 });
  // The admin can replace this image while the address stays the same, so it is not cached.
  return new Response(p.data, { headers: { "Content-Type": p.mime, "Cache-Control": "private, no-cache" } });
}
