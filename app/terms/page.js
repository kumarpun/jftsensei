import LegalPage from "@/components/LegalPage";
import { termsOfUse } from "@/lib/legal";

export const metadata = { title: "Terms of use – JFT Sensei" };

export default function TermsPage() {
  return <LegalPage title="Terms of use" sections={termsOfUse} />;
}
