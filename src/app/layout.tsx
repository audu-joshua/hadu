import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "hadu. | Find your next thing",
    template: "%s | hadu.",
  },
  description:
    "Discover what's happening around Yola, Adamawa. Find events, plan your time, and get ready to go.",
  applicationName: "hadu.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  openGraph: {
    title: "hadu. | Find your next thing",
    description:
      "A home for the events, people, and moments bringing Yola together.",
    siteName: "hadu.",
    locale: "en_NG",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
