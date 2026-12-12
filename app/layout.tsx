import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Sidebar } from "@/components/Sidebar";
import { SignInPrompt } from "@/components/SignInPrompt";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = {
  title: "ApexChess — Standard, Mutate & Shrink-Zone Chess",
  description:
    "A competitive online chess arena with Standard Chess, Mutate Chess, Shrink-Zone Chess and Mutant Royale. Live Elo, bots, puzzles and friend duels.",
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
        </Providers>
      </body>
    </html>
  );
}
