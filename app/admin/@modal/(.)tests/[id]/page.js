import SetDetail from "@/components/SetDetail";

// Intercepts in-app navigation to /admin/tests/[id] and shows the set over the current admin page (see layout.js).
export default async function SetModal({ params }) {
  const { id } = await params;
  return <SetDetail id={id} />;
}
