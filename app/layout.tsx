import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";
import { Providers } from "@/components/Providers";
import { Sidebar } from "@/components/Sidebar";
import { SignInPrompt } from "@/components/SignInPrompt";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = {
  title: "ApexChess — Standard, Mutate & Shrink-Zone Chess",
  description:
    "A competitive online chess arena with Standard Chess, Mutate Chess, Shrink-Zone Chess and Mutant Royale. Live Elo, bots, puzzles and friend duels.",
  applicationName: "ApexChess",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ApexChess",
  },
  formatDetection: { telephone: false },
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1b1b19",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <div className="app-shell">
            <Sidebar />
            <div className="app-main">
              <TopBar />
              <main className="content">{children}</main>
            </div>
          </div>
          <SignInPrompt />
          <PwaRegister />
        </Providers>
      </body>
    </html>
  );
}
