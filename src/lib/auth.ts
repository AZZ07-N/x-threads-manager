import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Twitter from "next-auth/providers/twitter";
import { prisma } from "@/lib/db";

/**
 * Mock mode is on when USE_MOCK_X=1 or no X client id is configured. In mock
 * mode we expose a single "Sign in with X (mock)" credentials provider that
 * upserts a fixed local user, so the whole app can be exercised before real
 * X API keys exist. When real keys are present the X OAuth 2.0 provider is
 * added as well.
 */
export const useMockX =
  process.env.USE_MOCK_X === "1" || !process.env.X_CLIENT_ID;

const MOCK_X_USER_ID = "mock-user";

export const { handlers, signIn, signOut, auth } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  providers: [
    ...(useMockX
      ? []
      : [
          Twitter({
            clientId: process.env.X_CLIENT_ID,
            clientSecret: process.env.X_CLIENT_SECRET,
          }),
        ]),
    Credentials({
      id: "mock",
      name: "Mock X account",
      credentials: {},
      authorize: async () => {
        if (!useMockX) return null;
        const user = await prisma.user.upsert({
          where: { xUserId: MOCK_X_USER_ID },
          update: {},
          create: {
            xUserId: MOCK_X_USER_ID,
            handle: "galaxyo.n.7",
            name: "Galaxy (mock)",
            accessToken: "mock-token",
          },
        });
        return { id: user.id, name: user.name ?? user.handle, handle: user.handle };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.handle = user.handle;
      }
      return token;
    },
    session({ session, token }) {
      if (token.userId) {
        session.user.id = token.userId as string;
        session.user.handle = (token.handle as string) ?? "";
      }
      return session;
    },
  },
});
