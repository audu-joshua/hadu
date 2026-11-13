import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Yola Tickets — Find your next thing",
    template: "%s | Yola Tickets",
  },
  description:
    "Discover what's happening around Yola, Adamawa. Find events, plan your time, and get ready to go.",
  applicationName: "Yola Tickets",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  openGraph: {
    title: "Yola Tickets — Find your next thing",
    description:
      "A home for the events, people, and moments bringing Yola together.",
    siteName: "Yola Tickets",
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
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
