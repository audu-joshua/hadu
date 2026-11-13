import { createNeonAuth } from "@neon/auth/next/server";

function getRequiredEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export const auth = createNeonAuth({
  baseUrl: getRequiredEnvironmentVariable("NEON_AUTH_BASE_URL"),
  cookies: {
    secret: getRequiredEnvironmentVariable("NEON_AUTH_COOKIE_SECRET"),
  },
});
