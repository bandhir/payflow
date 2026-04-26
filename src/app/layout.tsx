import type { Metadata } from "next";
import "./globals.css";
import { SolanaProviders } from "@/providers/SolanaProviders";

export const metadata: Metadata = {
  title: "PayFlow — Stablecoin Payments for Freelancers",
  description:
    "Receive, hold, earn, and spend USDC — the payment app built for cross-border freelancers on Solana.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <SolanaProviders>{children}</SolanaProviders>
      </body>
    </html>
  );
}
