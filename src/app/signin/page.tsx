import { redirect } from "next/navigation";
import { auth, useMockX } from "@/lib/auth";
import { mockSignIn, xSignIn } from "@/lib/auth-actions";
import { getServerT } from "@/lib/i18n/server";

export default async function SignInPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/");

  const { t } = await getServerT();
  const signInAction = useMockX ? mockSignIn : xSignIn;

  return (
    <div className="min-h-screen grid place-items-center px-6">
      <div className="grain" aria-hidden />
      <div className="w-full max-w-md text-center drift">
        <div className="eyebrow mb-3">{t("brand.vol")}</div>
        <h1 className="font-display text-[3.5rem] leading-[0.9] tracking-tight mb-2">
          <span className="italic font-light">x</span>
          <span className="text-vermilion">·</span>
          <span className="font-medium">threads</span>
        </h1>
        <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-ink-muted mb-12">
          {t("brand.sub")}
        </div>

        <p className="text-ink-muted leading-relaxed mb-10 max-w-sm mx-auto">
          {t("signin.intro")}
        </p>

        <form action={signInAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-3 bg-ink text-paper px-6 py-3.5 text-sm font-medium hover:bg-vermilion transition-colors"
          >
            <span className="font-mono text-paper/60 text-[11px]">𝕏</span>
            {useMockX ? t("signin.signInMock") : t("signin.signIn")}
          </button>
        </form>

        {useMockX && (
          <p className="mt-8 text-[11px] font-mono tracking-wide text-ink-muted/80 max-w-xs mx-auto">
            {t("signin.mockNote")}
          </p>
        )}
      </div>
    </div>
  );
}
