import { route, json, fail } from "@/lib/api";
import { revalidatePath } from "next/cache";
import { cancelPurchase } from "@/lib/customer";

// POST: customer cancels their own pending request. The purchase row and its admin notifications are deleted.
export const POST = route(async ({ user, params }) => {
  if (!(await cancelPurchase(user, Number(params.id)))) return fail(404, "No pending request found.", "not_found");
  revalidatePath("/admin/packages");
  revalidatePath("/admin/notifications");
  return json({ ok: true });
});
