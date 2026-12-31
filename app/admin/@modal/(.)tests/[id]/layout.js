import SetPopup from "@/components/SetPopup";

// The pop-up frame. It reads no data, so it opens at once (with loading.js inside) while page.js loads the set.
export default async function SetModalLayout({ children, params }) {
  const { id } = await params;
  return <SetPopup key={id}>{children}</SetPopup>;
}
