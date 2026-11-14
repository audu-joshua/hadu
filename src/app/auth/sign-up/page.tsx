import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthScreen } from "@/features/auth/components/auth-screen";
import { AuthScreenLoading } from "@/features/auth/components/auth-screen-loading";
import { getCreateEventReturnPath } from "@/features/auth/return-path";

type SignUpPageProps = {
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

export const metadata: Metadata = {
  title: "Your hadu. account",
  description: "Sign in or create an account to manage your hadu. events.",
};

export default function SignUpPage({ searchParams }: SignUpPageProps) {
  return (
    <Suspense fallback={<AuthScreenLoading />}>
      <SignUpContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignUpContent({ searchParams }: SignUpPageProps) {
  const { returnTo: requestedReturnTo } = await searchParams;
  const returnTo = getCreateEventReturnPath(requestedReturnTo);

  return <AuthScreen initialMode="sign-up" key="sign-up" returnTo={returnTo} />;
}
