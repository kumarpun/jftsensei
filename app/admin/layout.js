import { requireRole } from "@/lib/session";

export default async function AdminLayout({ children, modal }) {
  await requireRole("admin");
  return (
    <>
      {children}
      {modal}
    </>
  );
}
