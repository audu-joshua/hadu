import assert from "node:assert/strict";
import { test } from "node:test";
import { getTeamInvitationAppUrl } from "./team-invitation-url";

test("uses the current Vercel deployment for preview invitations", () => {
  assert.equal(
    getTeamInvitationAppUrl("https://dev.hadu.com.ng/api/invite", {
      vercelEnv: "preview",
      vercelUrl: "hadu-git-feature-preview.vercel.app",
      nodeEnv: "production",
    }),
    "https://hadu-git-feature-preview.vercel.app",
  );
});

test("uses the request origin for local invitations", () => {
  assert.equal(
    getTeamInvitationAppUrl("http://localhost:3000/api/invite", {
      nodeEnv: "development",
    }),
    "http://localhost:3000",
  );
});
