import type { Metadata, Viewport } from "next";
import { Urbanist } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/components/auth/auth-provider";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  variable: "--font-urbanist",
  display: "swap",
});

export const metadata: Metadata = {
  title: "easyQ — Your place in line, without the line.",
  description:
    "Queue management that respects everyone's time. Customers wait wherever they like, and your team serves them one by one.",
  generator: "dev",
  // Lets iPhone customers add the ticket page to the home screen, which iOS needs for web push.
  appleWebApp: { capable: true, title: "easyQ", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0B0D12",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={urbanist.variable}>
      <body className="font-sans">
        <AuthProvider>{children}</AuthProvider>
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
