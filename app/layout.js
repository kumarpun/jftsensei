import { Geist, Geist_Mono, Outfit } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import "./customer.css";
import "./admin.css";
import Nav from "@/components/Nav";
import TopBar from "@/components/TopBar";
import CxHeader from "@/components/CxHeader";
import CustomerNav from "@/components/CustomerNav";
import { getUser } from "@/lib/session";
import { buyEnabled } from "@/lib/settings";
import { unreadCount, listNotifications } from "@/lib/notifications";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Headings and prices on the customer Buy Packages page, as in the mobile app.
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: "700", preload: false });

export const metadata = {
  title: "JFTSENSEI",
  description: "JFT-Basic online mock test platform",
};

export const viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }) {
  const user = await getUser();
  const [unread, recent, buy] = await Promise.all([
    user ? (user.role === "admin" ? unreadCount("admin", null) : unreadCount("user", user.id)).catch(() => 0) : 0,
    user?.role === "admin" ? listNotifications("admin", null, 8).catch(() => []) : [],
    user?.role === "customer" && buyEnabled(),
  ]);
  const stored = (await cookies()).get("theme")?.value;
  const side = (await cookies()).get("side")?.value === "min" ? "min" : "full";
  const theme = stored === "dark" ? "dark" : "light"; // light unless the user picked dark
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable}`} data-theme={theme} data-side={side} data-role={user?.role} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <div className={user ? (user.role === "customer" ? "shell no-side" : "shell") : undefined}>
          {user?.role !== "customer" && <Nav user={user} collapsed={side === "min"} unread={unread} />}
          {user ? (
            <div className="main-col">
              <TopBar user={user} unread={unread} recent={recent.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, is_read: !!n.is_read, at: new Date(n.created_at).toISOString() }))} />
              {user.role === "customer" && <CxHeader user={{ name: user.name, email: user.email }} unread={unread} />}
              <main className="container">{children}</main>
              {user.role === "customer" && <CustomerNav buy={buy} />}
            </div>
          ) : (
            <main className="container">{children}</main>
          )}
        </div>
      </body>
    </html>
  );
}
