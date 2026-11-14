import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthScreen } from "@/features/auth/components/auth-screen";
import { AuthScreenLoading } from "@/features/auth/components/auth-screen-loading";
import { getCreateEventReturnPath } from "@/features/auth/return-path";

type SignInPageProps = {
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Your hadu. account",
  description: "Sign in or create an account to manage your hadu. events.",
};

export default function SignInPage({ searchParams }: SignInPageProps) {
  return (
    <Suspense fallback={<AuthScreenLoading />}>
      <SignInContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInContent({ searchParams }: SignInPageProps) {
  const { returnTo: requestedReturnTo } = await searchParams;
  const returnTo = getCreateEventReturnPath(requestedReturnTo);

  return <AuthScreen initialMode="sign-in" key="sign-in" returnTo={returnTo} />;
}
