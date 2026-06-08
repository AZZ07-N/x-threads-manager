"use server";

import { signIn, signOut } from "@/lib/auth";

/** Sign in via the mock X provider (dev/no-keys mode). */
export async function mockSignIn() {
  await signIn("mock", { redirectTo: "/" });
}

/** Begin the real X OAuth 2.0 flow (when X API keys are configured). */
export async function xSignIn() {
  await signIn("twitter", { redirectTo: "/" });
}

export async function doSignOut() {
  await signOut({ redirectTo: "/signin" });
}
