import type { Metadata } from "next";
import { Bebas_Neue, Fraunces, Great_Vibes, Outfit } from "next/font/google";
import { assetPath } from "@/lib/site-path";
import "./globals.css";

const display = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
});

const serif = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
});

const sans = Outfit({
  subsets: ["latin"],
  variable: "--font-sans",
});

const script = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-script",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Ishank's 2026",
  description:
    "A scroll-driven journey through Ishank Choudhary's 2026: five professional legs, public writing, and GitHub activity.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${serif.variable} ${sans.variable} ${script.variable}`}
    >
      <head>
        <meta property="og:title" content="Ishank's 2026" />
        <meta property="og:image" content={assetPath("/og.jpg")} />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
