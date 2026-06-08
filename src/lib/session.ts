import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** Current session or null. */
export async function getSession() {
  return auth();
}

/**
 * Returns the signed-in user's local id, redirecting to /signin if there is no
 * session. Use in server components and route handlers that require auth.
 */
export async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");
  return session.user.id;
}
