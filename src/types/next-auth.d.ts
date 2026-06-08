import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    /** Our local User.id (cuid). */
    id?: string;
    /** x.com handle, e.g. "galaxyo.n.7". */
    handle?: string;
  }

  interface Session {
    user: {
      id: string;
      handle: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    handle?: string;
  }
}
