import Link from "next/link";
import { HaduWordmark } from "./hadu-wordmark";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="hadu home">
        <HaduWordmark />
      </Link>
      <nav className="header-links" aria-label="Main navigation">
        <Link href="/#events">Explore</Link>
        <Link href="/#organisers">For organisers</Link>
        <Link className="header-cta" href="/#events">
          Find an event <span aria-hidden="true">↗</span>
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link className="footer-brand" href="/" aria-label="hadu home">
        <HaduWordmark />
      </Link>
      <span>Made for good days and great nights in Yola.</span>
      <nav className="footer-links" aria-label="Footer navigation">
        <Link href="/#events">Explore events</Link>
        <Link href="/#organisers">Organisers</Link>
      </nav>
    </footer>
  );
}
