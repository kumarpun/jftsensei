import SetDetail from "@/components/SetDetail";
import SetPopup from "@/components/SetPopup";

// Intercepts in-app navigation to /admin/tests/[id] and shows the set over the current admin page.
export default async function SetModal({ params }) {
  const { id } = await params;
  return (
    <SetPopup key={id}>
      <SetDetail id={id} popup />
    </SetPopup>
  );
}
