import { Suspense } from "react";
import AdminTests from "@/app/admin/page";
import SetLoading from "@/app/admin/@modal/(.)tests/[id]/loading";
import SetDetail from "@/components/SetDetail";
import SetPopup from "@/components/SetPopup";

// A reload or direct visit: the same pop-up over the same list as when a set is opened inside the admin (see app/admin/@modal).
export default async function AdminTestDetail({ params, searchParams }) {
  const { id } = await params;
  return (
    <>
      <Suspense fallback={null}><AdminTests searchParams={searchParams} /></Suspense>
      <SetPopup key={id} direct>
        <Suspense fallback={<SetLoading />}><SetDetail id={id} restore /></Suspense>
      </SetPopup>
    </>
  );
}
