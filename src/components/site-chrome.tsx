import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Yola Tickets home">
        <span className="brand-mark" aria-hidden="true">
          <TicketIcon />
        </span>
        <span className="brand-word">
          Yola <span>Tickets</span>
        </span>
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
      <Link className="footer-brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          <TicketIcon />
        </span>
        Yola Tickets
      </Link>
      <span>Made for good days and great nights in Yola.</span>
      <nav className="footer-links" aria-label="Footer navigation">
        <Link href="/#events">Explore events</Link>
        <Link href="/#organisers">Organisers</Link>
      </nav>
    </footer>
  );
}

function TicketIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7.5A2.5 2.5 0 0 0 6.5 5h11A2.5 2.5 0 0 0 20 7.5v2a2.5 2.5 0 0 0 0 5v2a2.5 2.5 0 0 0-2.5 2.5h-11A2.5 2.5 0 0 0 4 16.5v-2a2.5 2.5 0 0 0 0-5v-2Z"
        fill="currentColor"
      />
      <path
        d="M12 8.5v1m0 2v1m0 2v1"
        stroke="#245c46"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}
