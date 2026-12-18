import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell } from "@/components/app-shell";
import { getSessionUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/entitlements";
import "./globals.css";

export const metadata: Metadata = {
  title: "PhysioMotion AI — Movement learning studio",
  description:
    "Explore licensed 3D anatomy, draft movement illustrations and study tools for physiotherapy movement vocabulary. Educational prototype, not medical advice.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, cookieStore] = await Promise.all([getSessionUser(), cookies()]);
  const entitlements = await getEntitlements(user).catch(() => ({ tier: "free" as const, planKey: null, isActivePaid: false, isOwner: false, aiChatLimitPerMinute: 8 }));
  const initialTheme = cookieStore.get("physiomotion-theme")?.value === "dark" ? "dark" : "light";
  const initialCollapsed = cookieStore.get("physiomotion-nav-collapsed")?.value === "1";

  return (
    <html lang="en" data-theme={initialTheme} data-scroll-behavior="smooth">
      <body>
        <AppShell user={user} entitlements={entitlements} initialTheme={initialTheme} initialCollapsed={initialCollapsed}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
