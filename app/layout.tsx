import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";
import { Providers } from "@/components/Providers";
import { Sidebar } from "@/components/Sidebar";
import { SignInPrompt } from "@/components/SignInPrompt";
import { TopBar } from "@/components/TopBar";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL &&
  /^https?:\/\//.test(process.env.NEXT_PUBLIC_SITE_URL)
    ? process.env.NEXT_PUBLIC_SITE_URL
    : "https://apexchess.6h78pgdc6v.workers.dev";

const DESCRIPTION =
  "A competitive online chess arena with Standard Chess, Mutate Chess, Shrink-Zone Chess and Mutant Royale. Live Elo, bots, puzzles and friend duels.";

const SHARE_IMAGE = {
  url: "/share/apexchess.png",
  width: 1200,
  height: 630,
  alt: "ApexChess — Standard, Mutate, Shrink-Zone and Mutant Royale",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ApexChess — Standard, Mutate & Shrink-Zone Chess",
    template: "%s · ApexChess",
  },
  description: DESCRIPTION,
  applicationName: "ApexChess",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "ApexChess",
    title: "ApexChess — Four ways to play chess",
    description: DESCRIPTION,
    url: "/",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "ApexChess — Four ways to play chess",
    description: DESCRIPTION,
    images: [SHARE_IMAGE.url],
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
