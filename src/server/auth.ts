// Google sign-in. Only the leaderboards need it; the game is open to guests.
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

import { env } from "~/env";

/** False until the Google keys are set; the page then offers no sign-in. */
export const signInReady = !!(env.AUTH_SECRET && env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

export const { handlers, auth } = NextAuth({
  // "openid" alone: Google sends an account number and no name or email.
  providers: [Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET, authorization: { params: { scope: "openid" } } })],
  secret: env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },
  callbacks: {
    jwt: ({ token, account }) => {
      // Without this the id would be a new random one at every sign-in.
      if (account) token.sub = account.providerAccountId;
      return token;
    },
    session: ({ session, token }) => ({ ...session, user: { ...session.user, id: token.sub! } }),
  },
});

/** The signed-in account's id, or null for a guest. */
export const accountId = async () => (signInReady ? ((await auth())?.user?.id ?? null) : null);
