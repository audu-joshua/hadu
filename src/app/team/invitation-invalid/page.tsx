import Link from "next/link";
import Image from "next/image";

export default function InvitationInvalidPage() {
  return (
    <main className="team-invitation-invalid">
      <Link aria-label="hadu home" className="team-invitation-brand" href="/">
        <Image
          alt=""
          className="brand-wordmark-image"
          height={1416}
          src="/hadu-brand-assets (1)/1-wordmark/hadu-wordmark-color-light.svg"
          width={3026}
        />
      </Link>
      <section aria-labelledby="team-invitation-invalid-heading" className="team-invitation-invalid-card">
        <span aria-hidden="true" className="team-invitation-icon">
          <svg fill="none" viewBox="0 0 48 48">
            <rect x="10" y="21" width="28" height="20" rx="4" />
            <path d="M16 21v-7a8 8 0 0 1 16 0v7m-8 9v4" />
          </svg>
        </span>
        <p className="section-kicker">Event team invitation</p>
        <h1 id="team-invitation-invalid-heading">Event access is locked</h1>
        <p>
          This invitation may have expired, been revoked, or had its access
          disabled. Ask the event organiser if you need access again.
        </p>
        <Link className="button-secondary" href="/">
          Back to hadu.
        </Link>
      </section>
      <span className="team-invitation-footer">Discover events. Create moments. Connect in Yola.</span>
    </main>
  );
}
