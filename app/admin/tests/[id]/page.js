import SetDetail from "@/components/SetDetail";

// Full page, shown on a direct visit or refresh. Links inside the admin open the same set in a pop-up (see app/admin/@modal).
export default async function AdminTestDetail({ params }) {
  const { id } = await params;
  return <SetDetail id={id} />;
}
