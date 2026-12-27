import LegalPage from "@/components/LegalPage";
import { privacyPolicy } from "@/lib/legal";

export const metadata = { title: "Privacy policy – JFT Sensei" };

export default function PrivacyPage() {
  return <LegalPage title="Privacy policy" sections={privacyPolicy} />;
}
