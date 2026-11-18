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
            <path d="M12 9h24a3 3 0 0 1 3 3v7a5 5 0 0 0 0 10v7a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3v-7a5 5 0 0 0 0-10v-7a3 3 0 0 1 3-3Z" />
            <path d="m19 19 10 10m0-10L19 29" />
          </svg>
        </span>
        <p className="section-kicker">Event team invitation</p>
        <h1 id="team-invitation-invalid-heading">This link is no longer active</h1>
        <p>
          It may have expired, been revoked, or had its access disabled. Ask
          the event organiser to send you a new invitation.
        </p>
        <Link className="button-secondary" href="/">
          Back to hadu.
        </Link>
      </section>
      <span className="team-invitation-footer">Discover events. Create moments. Connect in Yola.</span>
    </main>
  );
}
