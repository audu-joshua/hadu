import type { Metadata } from "next";
import Link from "next/link";
import { HaduWordmark } from "@/components/hadu-wordmark";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function AdminNotFound() {
  return (
    <main className="admin-not-found">
      <Link aria-label="hadu home" className="admin-not-found-brand" href="/">
        <HaduWordmark />
      </Link>
      <section aria-labelledby="admin-not-found-heading">
        <span aria-hidden="true" className="admin-not-found-code">
          404
        </span>
        <p className="section-kicker">Page not found</p>
        <h1 id="admin-not-found-heading">This page isn&apos;t here.</h1>
        <p>
          The address may be incorrect, or the page may no longer be available.
          Let&apos;s get you back to Hadu.
        </p>
        <Link className="button-primary" href="/">
          Back to Hadu
        </Link>
      </section>
      <span className="admin-not-found-footer">
        Discover events. Create moments. Connect in Yola.
      </span>
    </main>
  );
}
