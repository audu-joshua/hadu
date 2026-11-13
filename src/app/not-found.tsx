import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found">
      <p className="section-kicker">That one got away</p>
      <h1>We can’t find that event.</h1>
      <p>It may have moved, or it may no longer be published.</p>
      <Link className="button-secondary" href="/">
        Back to all events
      </Link>
    </main>
  );
}
