export type PaystackMode = "test" | "live";

export function getPaystackMode(vercelEnvironment: string | undefined): PaystackMode {
  return vercelEnvironment === "production" ? "live" : "test";
}

export function isPaystackSecretForMode(
  secret: string | undefined,
  mode: PaystackMode,
): secret is string {
  return typeof secret === "string" &&
    secret.startsWith(mode === "live" ? "sk_live_" : "sk_test_");
}

export function isPaystackSubaccountReady(
  subaccountCode: string | null,
  subaccountMode: string,
  mode: PaystackMode,
) {
  return Boolean(subaccountCode) && subaccountMode === mode;
}
