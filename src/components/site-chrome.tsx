import Link from "next/link";
import { HaduWordmark } from "./hadu-wordmark";
import { SiteHeader } from "./site-header";

export { SiteHeader };

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link className="footer-brand" href="/" aria-label="hadu home">
        <HaduWordmark />
      </Link>
      <span>Made for good days and great nights in Yola.</span>
      <nav className="footer-links" aria-label="Footer navigation">
        <Link href="/events">Explore events</Link>
        <Link href="/#organisers">Organisers</Link>
        <Link href="/privacy-policy">Privacy</Link>
        <Link href="/terms-of-service">Terms</Link>
      </nav>
      <a className="footer-email" href="mailto:hello@hadu.com.ng">
        hello@hadu.com.ng
      </a>
    </footer>
  );
}
