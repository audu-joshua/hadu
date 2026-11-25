import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const socialImage =
  "/hadu-brand-assets%20(1)/5-social/og-image-1200x630.png";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://hadu.com.ng"
    : "http://localhost:3000");

export const metadata: Metadata = {
  title: {
    default: "hadu. | Discover. Create. Connect.",
    template: "%s | hadu.",
  },
  description:
    "Discover what's happening around Yola, Adamawa. Find events, plan your time, and get ready to go.",
  applicationName: "hadu.",
  icons: {
    icon: [
      { url: "/favicon-64.png", type: "image/png", sizes: "64x64" },
      { url: "/favicon.ico", type: "image/x-icon" },
    ],
  },
  metadataBase: new URL(siteUrl),
  openGraph: {
    title: "hadu. | Discover. Create. Connect.",
    description:
      "A home for the events, people, and moments bringing Yola together.",
    siteName: "hadu.",
    locale: "en_NG",
    type: "website",
    images: [
      {
        url: socialImage,
        width: 1200,
        height: 630,
        alt: "hadu. | Discover. Connect. Create.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: [socialImage],
  },
};

export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: ReactNode;
  modal: ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        {modal}
        <Analytics />
      </body>
    </html>
  );
}
