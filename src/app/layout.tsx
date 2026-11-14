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
    default: "hadu. | Discover. Create. Connect.",
    template: "%s | hadu.",
  },
  description:
    "Discover what's happening around Yola, Adamawa. Find events, plan your time, and get ready to go.",
  applicationName: "hadu.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  openGraph: {
    title: "hadu. | Discover. Create. Connect.",
    description:
      "A home for the events, people, and moments bringing Yola together.",
    siteName: "hadu.",
    locale: "en_NG",
    type: "website",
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
      </body>
    </html>
  );
}
