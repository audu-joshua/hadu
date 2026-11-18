import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Learn how hadu. collects, uses, and protects information when you use our event platform.",
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <SiteHeader />
      <main className="legal-page">
        <article className="legal-document">
          <Link className="legal-back-link" href="/">
            Back to hadu.
          </Link>
          <p className="section-kicker">Your information, clearly explained</p>
          <h1>Privacy Policy</h1>
          <p className="legal-updated">Last updated: November 18, 2026</p>
          <p>
            This Privacy Policy explains how hadu. (“Hadu,” “we,” “us,” or
            “our”) handles information when you visit hadu.com.ng or use our
            event discovery, ticketing, and event-organising services (the
            “Service”).
          </p>

          <section>
            <h2>Information we collect</h2>
            <p>Depending on how you use the Service, we may collect:</p>
            <ul>
              <li>
                <strong>Account information:</strong> your name, email address,
                and account and authentication data when you register or sign
                in. Authentication is provided by Neon.
              </li>
              <li>
                <strong>Ticket and order information:</strong> the name, email
                address, and phone number you provide at checkout, the tickets
                you select, and order and payment status.
              </li>
              <li>
                <strong>Event and organiser information:</strong> event
                descriptions, dates, venues, contact details, poster images,
                organiser details, and information needed to manage an event
                or its payouts.
              </li>
              <li>
                <strong>Messages and support requests:</strong> information
                you include when you contact us or reply to a Service email.
              </li>
              <li>
                <strong>Technical information:</strong> information necessary
                to operate and protect the Service, such as request, device,
                and diagnostic data handled by our hosting and infrastructure
                providers.
              </li>
            </ul>
            <p>
              The Service also uses essential browser storage: cookies for
              authentication and session continuity, local storage for event
              drafts, and session storage for checkout continuity. You can
              clear browser storage in your browser settings, but some Service
              features may then stop working.
            </p>
          </section>

          <section>
            <h2>How we use information</h2>
            <p>We use information to:</p>
            <ul>
              <li>provide accounts, event listings, ticketing, and support;</li>
              <li>process orders and coordinate event communications;</li>
              <li>help organisers create and manage events and payouts;</li>
              <li>send transactional messages, such as account and ticket emails;</li>
              <li>secure, maintain, and improve the Service; and</li>
              <li>meet legal obligations and address disputes or misuse.</li>
            </ul>
          </section>

          <section>
            <h2>When information is shared</h2>
            <p>
              We share information only as needed to provide and protect the
              Service:
            </p>
            <ul>
              <li>
                <strong>Event organisers:</strong> buyer details needed to
                manage ticket orders and event attendance may be shared with
                the organiser of the event you book.
              </li>
              <li>
                <strong>Service providers:</strong> Neon provides authentication,
                database, and storage infrastructure; Paystack processes
                payments; and Resend delivers Service emails. These providers
                process information to provide their services.
              </li>
              <li>
                <strong>Legal and safety:</strong> we may disclose information
                when required by law or when reasonably necessary to protect
                users, the public, or the Service.
              </li>
              <li>
                <strong>Business changes:</strong> information may be
                transferred as part of a merger, acquisition, or transfer of
                the Service, subject to applicable law.
              </li>
            </ul>
            <p>
              We do not sell personal information. Payment card details are
              handled by Paystack; Hadu does not receive or store your full
              card number or security code.
            </p>
          </section>

          <section>
            <h2>Retention and security</h2>
            <p>
              We keep information for as long as needed to operate the Service,
              support events and orders, resolve disputes, and meet legal,
              accounting, and security requirements. Retention periods depend
              on the type of information and why it was collected. We use
              reasonable safeguards, but no online service can guarantee
              absolute security.
            </p>
          </section>

          <section>
            <h2>Your choices and requests</h2>
            <p>
              You can ask us to access, correct, or delete personal information
              associated with you, subject to information we must keep for
              legal, security, or transaction-record purposes. Contact us at{" "}
              <a href="mailto:hello@hadu.com.ng">hello@hadu.com.ng</a>. We may
              need to verify your identity before responding.
            </p>
          </section>

          <section>
            <h2>Children and third-party services</h2>
            <p>
              The Service is not directed to children under 13, and we do not
              knowingly ask them to provide personal information. The Service
              may link to websites or services operated by others; their
              privacy practices are governed by their own policies.
            </p>
          </section>

          <section>
            <h2>Changes and contact</h2>
            <p>
              We may update this Policy as the Service changes. We will post
              the updated version here and revise the date above. Questions or
              privacy requests can be sent to{" "}
              <a href="mailto:hello@hadu.com.ng">hello@hadu.com.ng</a>.
            </p>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
