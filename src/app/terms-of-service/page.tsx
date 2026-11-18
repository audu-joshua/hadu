import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Read the terms that apply when you use hadu. to discover events, buy tickets, or organise events.",
};

export default function TermsOfServicePage() {
  return (
    <>
      <SiteHeader />
      <main className="legal-page">
        <article className="legal-document">
          <Link className="legal-back-link" href="/">
            Back to hadu.
          </Link>
          <p className="section-kicker">The ground rules</p>
          <h1>Terms of Service</h1>
          <p className="legal-updated">Last updated: November 18, 2026</p>
          <p>
            These Terms of Service (“Terms”) apply when you visit hadu.com.ng
            or use Hadu’s event discovery, ticketing, and event-organising
            services (“Service”). By using the Service, you agree to these
            Terms. If you do not agree, do not use the Service.
          </p>

          <section>
            <h2>What Hadu provides</h2>
            <p>
              Hadu provides tools for discovering events, managing event
              listings, and facilitating ticket orders. Unless a listing
              expressly says otherwise, the event is organised by the
              independent organiser shown on that listing—not by Hadu. We do
              not guarantee that an event will take place or that an organiser
              will meet every expectation.
            </p>
          </section>

          <section>
            <h2>Accounts</h2>
            <p>
              Some features require an account. Provide accurate information,
              keep your sign-in details secure, and tell us promptly if you
              believe your account has been used without permission. You are
              responsible for activity carried out through your account, except
              where applicable law provides otherwise.
            </p>
          </section>

          <section>
            <h2>Tickets and payments</h2>
            <p>
              Ticket availability, prices, limits, and event details are shown
              on the relevant listing and at checkout. Review your order before
              confirming it. Payments are processed by Paystack and are subject
              to its terms and payment methods. A ticket is issued after the
              order is successfully confirmed.
            </p>
            <p>
              Hadu’s platform fees, where applicable, are described on our{" "}
              <Link href="/pricing">pricing page</Link> and presented to
              organisers. Hadu does not currently provide an in-product refund
              flow. For event changes, cancellations, or refund requests,
              contact the organiser using the event listing; you may also
              contact Hadu at{" "}
              <a href="mailto:hello@hadu.com.ng">hello@hadu.com.ng</a> for
              assistance. Nothing in these Terms removes rights you have under
              applicable consumer-protection law.
            </p>
          </section>

          <section>
            <h2>Rules for organisers</h2>
            <p>
              If you publish or manage an event, you are responsible for the
              accuracy of its listing, having the permissions and approvals
              needed to run it, delivering the event as described, and
              responding to attendees. Do not submit content that is unlawful,
              misleading, infringing, or unsafe. Hadu may review, decline,
              change visibility of, or remove a listing to protect users or
              comply with law.
            </p>
          </section>

          <section>
            <h2>Your content</h2>
            <p>
              You keep the rights you hold in content you submit. You give Hadu
              permission to host, display, reproduce, and format that content
              as reasonably necessary to operate, promote, and improve the
              Service and the events you choose to list. You confirm that you
              have the rights needed to submit it. You can contact us to
              discuss removal of content you submitted.
            </p>
          </section>

          <section>
            <h2>Acceptable use</h2>
            <p>
              Do not misuse the Service, interfere with its operation, attempt
              to access another person’s account or data, submit fraudulent
              orders, evade event or ticket restrictions, or use the Service
              for unlawful or harmful activity. We may restrict or suspend
              access when reasonably needed to enforce these Terms, protect
              users, or meet legal obligations.
            </p>
          </section>

          <section>
            <h2>Availability and liability</h2>
            <p>
              We work to keep the Service available and accurate, but it may
              occasionally be interrupted or contain errors. To the extent
              permitted by law, Hadu is not responsible for an event
              organiser’s acts, omissions, or event delivery, or for indirect
              losses arising from use of the Service. Nothing in these Terms
              limits liability that cannot lawfully be limited or excludes
              rights that cannot lawfully be excluded.
            </p>
          </section>

          <section>
            <h2>Changes and contact</h2>
            <p>
              We may update these Terms as the Service changes. We will post
              the updated version here and revise the date above. Continued use
              after an update means you accept the revised Terms to the extent
              permitted by law. Questions can be sent to{" "}
              <a href="mailto:hello@hadu.com.ng">hello@hadu.com.ng</a>.
            </p>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
