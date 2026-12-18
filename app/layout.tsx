import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { getSessionUser } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "PhysioMotion AI — Movement learning studio",
  description: "An interactive learning space for understanding physiotherapy movement terminology.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getSessionUser();

  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth">
      <body>
        <AppShell user={user}>{children}</AppShell>
      </body>
    </html>
  );
}
