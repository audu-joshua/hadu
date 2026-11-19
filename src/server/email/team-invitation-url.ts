type TeamInvitationEnvironment = {
  vercelEnv?: string;
  vercelUrl?: string;
  nodeEnv?: string;
};

export function getTeamInvitationAppUrl(
  requestUrl: string,
  environment: TeamInvitationEnvironment = {
    vercelEnv: process.env.VERCEL_ENV,
    vercelUrl: process.env.VERCEL_URL,
    nodeEnv: process.env.NODE_ENV,
  },
): string | undefined {
  if (environment.vercelEnv === "preview" && environment.vercelUrl) {
    return `https://${environment.vercelUrl}`;
  }

  if (environment.nodeEnv === "development") {
    return new URL(requestUrl).origin;
  }

  return undefined;
}
