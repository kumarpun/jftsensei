import { notFound, redirect } from "next/navigation";
import { queryOne } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { hasTestAccess } from "@/lib/access";
import { toViewUrl } from "@/lib/googleForm";
import { backTo } from "@/lib/back";
import FormViewer from "@/components/FormViewer";

// Google serves a form inside another page with ?embedded=true. A forms.gle short link would drop that, so it is expanded first.
async function embedUrl(link) {
  try {
    let url = new URL(toViewUrl(link));
    if (url.hostname === "forms.gle") {
      const res = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(5000) });
      url = new URL(toViewUrl(res.headers.get("location") || ""));
    }
    if (url.hostname !== "docs.google.com") return link;
    url.searchParams.set("embedded", "true");
    return url.toString();
  } catch {
    return link;
  }
}

export default async function FormPage({ params, searchParams }) {
  const { id } = await params;
  const { from } = await searchParams;
  const user = await requireRole("customer");
  const test = await queryOne("SELECT id, title, form_url, duration_seconds FROM tests WHERE id = ? AND is_published = 1", [Number(id)]);
  if (!test?.form_url) notFound();
  if (!(await hasTestAccess(user.id, test.id))) redirect("/customer/packages");
  return <FormViewer title={test.title} src={await embedUrl(test.form_url)} link={test.form_url} seconds={Number(test.duration_seconds) || 0} backHref={backTo(from)} />;
}
