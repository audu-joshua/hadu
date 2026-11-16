import type { Metadata } from "next";
import { Suspense } from "react";
import { AppLoader } from "@/components/app-loader";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { CheckoutReturn } from "@/features/events/components/checkout-return";

type CheckoutReturnPageProps = {
  searchParams: Promise<{ reference?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Your tickets",
  description: "Confirm your Hadu event ticket payment and view your tickets.",
};

export default function CheckoutReturnPage({
  searchParams,
}: CheckoutReturnPageProps) {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<CheckoutReturnLoading />}>
        <CheckoutReturnContent searchParams={searchParams} />
      </Suspense>
      <SiteFooter />
    </>
  );
}

async function CheckoutReturnContent({
  searchParams,
}: CheckoutReturnPageProps) {
  const { reference } = await searchParams;
  const paymentReference = Array.isArray(reference) ? reference[0] : reference;
  const isValidReference = /^hadu_[a-f0-9]{32}$/i.test(paymentReference ?? "");

  return (
    isValidReference && paymentReference ? (
      <CheckoutReturn reference={paymentReference} />
    ) : (
      <main className="checkout-return-page">
        <section className="checkout-return-card">
          <p className="section-kicker">Payment status</p>
          <h1>We could not find this order.</h1>
          <p>Return to your event and try checkout again.</p>
        </section>
      </main>
    )
  );
}

function CheckoutReturnLoading() {
  return (
    <main className="checkout-return-page">
      <section aria-live="polite" className="checkout-return-card">
        <AppLoader
          className="checkout-return-loader"
          label="Confirming your payment"
          size="large"
        />
        <p className="section-kicker">Secure checkout</p>
        <h1>Confirming your payment</h1>
        <p>We’re checking the payment directly with Paystack.</p>
      </section>
    </main>
  );
}
