import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";
import Landing from "@/components/Landing";
import "./landing.css";

export const metadata = {
  title: "JFT Sensei – JFT-Basic practice for learners from Nepal",
  description: "Practise for JFT-Basic with free question sets, kanji and conversation practice, and job interview PDFs in Japanese and Nepali.",
};

export default async function Home() {
  const user = await getUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/customer/packages");
  return <Landing />;
}
