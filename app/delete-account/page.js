import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Delete your account – JFT Sensei" };

// Linked from the Google Play listing (account deletion URL). Keep in step with deleteCustomerAccount in lib/customer.js.
const sections = [
  ["In the app", "1. Sign in to JFT Sensei.\n2. Tap the settings icon at the top right.\n3. Tap Delete account and confirm.\nYour account is deleted straight away."],
  ["Without the app", "Send a WhatsApp message to +977 9714393399 with the words \"Delete my account\" and the email address of your account. We may ask you to confirm that the account is yours before we delete it."],
  ["What is deleted", "Your name, email address and password, sign-in records, package history, test answers and results. Any active package ends. This cannot be undone."],
  ["What may be kept", "Notices about your account or package requests, which can include your name and email address, may remain in our records. WhatsApp chats and Google Forms responses are kept separately. Ask us in the same message if you want these removed too."],
];

export default function DeleteAccountPage() {
  return <LegalPage title="Delete your account" sections={sections} />;
}
