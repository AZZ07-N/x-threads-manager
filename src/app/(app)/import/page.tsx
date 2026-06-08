"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Masthead } from "@/components/Masthead";
import { parseMarkdownThreads } from "@/lib/importers/markdown";
import { TWEET_LIMIT, tweetWeightedLength } from "@/lib/tweet-utils";
import { useT } from "@/lib/i18n/context";

const pad = (n: number) => String(n).padStart(2, "0");

export default function ImportPage() {
  const router = useRouter();
  const { t } = useT();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const threads = useMemo(() => parseMarkdownThreads(text), [text]);
  const stats = useMemo(() => {
    let tweets = 0;
    let over = 0;
    for (const th of threads) {
      tweets += th.tweets.length;
      over += th.tweets.filter((t) => tweetWeightedLength(t) > TWEET_LIMIT).length;
    }
    return { threadCount: threads.length, tweets, over };
  }, [threads]);

  const canImport = stats.threadCount > 0 && stats.over === 0 && !saving;

  async function importDrafts() {
    if (!canImport) return;
    setSaving(true);
    setError(null);
    const res = await fetch("/api/threads/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threads: threads.map((t) => ({ title: t.title, tweets: t.tweets })),
      }),
    });
    if (!res.ok) {
      setSaving(false);
      setError(t("import.failed"));
      return;
    }
    router.push("/drafts");
    router.refresh();
  }

  return (
    <div className="px-12 lg:px-20 py-14 max-w-6xl">
      <Masthead
        section={t("import.section")}
        meta={t("import.meta")}
        count={pad(stats.threadCount)}
        total={pad(stats.threadCount)}
        status={
          stats.over > 0
            ? { dot: "pending", label: t("import.overLimit", { n: stats.over }) }
            : threads.length === 0
              ? { dot: "rest", label: t("import.waiting") }
              : { dot: "rest", label: t("import.ready") }
        }
      />

      <section
        className="py-12 grid lg:grid-cols-[1fr_1px_1fr] gap-10 drift"
        style={{ animationDelay: "120ms" }}
      >
        <div>
          <div className="eyebrow mb-3">{t("import.source")}</div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("import.placeholder")}
            spellCheck={false}
            className="w-full min-h-[28rem] bg-surface border border-rule px-5 py-4 font-mono text-sm leading-relaxed text-ink outline-none resize-y focus:border-ink transition-colors placeholder:text-ink-muted/60"
          />
          <p className="mt-3 text-xs text-ink-muted">
            {t("import.hintPre")}{" "}
            <span className="font-mono text-ink">---</span> {t("import.hintMid")}{" "}
            <span className="font-mono text-ink"># heading</span>{" "}
            {t("import.hintPost")}
          </p>
        </div>

        <div aria-hidden className="hidden lg:block bg-rule" />

        <div>
          <div className="eyebrow mb-3">
            {t("import.preview")} · {pad(stats.threadCount)}{" "}
            {stats.threadCount === 1 ? t("import.thread") : t("import.threads")}
          </div>
          {threads.length === 0 ? (
            <div className="border border-dashed border-rule p-10 text-center text-ink-muted">
              <div className="font-display italic text-2xl mb-2">
                {t("import.nothingTitle")}
              </div>
              <div className="text-sm">{t("import.nothingBody")}</div>
            </div>
          ) : (
            <div className="space-y-10">
              {threads.map((th, ti) => (
                <div key={ti}>
                  <div className="font-display italic text-xl text-ink-soft mb-3">
                    {th.title || t("import.untitledN", { n: ti + 1 })}
                  </div>
                  <ol className="space-y-5">
                    {th.tweets.map((tw, i) => {
                      const len = tweetWeightedLength(tw);
                      const over = len > TWEET_LIMIT;
                      return (
                        <li key={i} className="grid grid-cols-[3rem_1fr] gap-4">
                          <div className="numerals text-xs text-ink-muted pt-1">
                            {pad(i + 1)}
                          </div>
                          <div>
                            <p className="text-ink leading-[1.55] whitespace-pre-wrap">
                              {tw}
                            </p>
                            <div
                              className={`mt-2 numerals text-[11px] ${over ? "text-vermilion" : "text-ink-muted"}`}
                            >
                              {len}
                              <span className="text-rule">/{TWEET_LIMIT}</span>
                              {over && (
                                <span className="ms-2 uppercase tracking-[0.18em] text-[10px]">
                                  {t("editor.exceeds")}
                                </span>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <footer
        className="border-t border-rule pt-6 flex flex-wrap items-end justify-between gap-6 drift"
        style={{ animationDelay: "240ms" }}
      >
        <div className="grid grid-cols-3 gap-10">
          <Stat label={t("import.stat.threads")} value={pad(stats.threadCount)} />
          <Stat label={t("import.stat.tweets")} value={pad(stats.tweets)} />
          <Stat
            label={t("import.stat.overLimit")}
            value={pad(stats.over)}
            tone={stats.over > 0 ? "alert" : "muted"}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {error && (
            <span className="text-vermilion text-xs font-mono me-2">{error}</span>
          )}
          <Link
            href="/drafts"
            className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink px-2 py-3 transition-colors"
          >
            {t("import.cancel")}
          </Link>
          <button
            type="button"
            onClick={importDrafts}
            disabled={!canImport}
            className="inline-flex items-center gap-3 bg-ink text-paper px-5 py-3 text-sm font-medium hover:bg-vermilion transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-ink"
          >
            <span className="font-mono text-paper/55 text-[10px]">+</span>
            {saving
              ? t("import.importing")
              : t("import.add", { n: stats.threadCount })}
          </button>
        </div>
      </footer>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "muted",
}: {
  label: string;
  value: string;
  tone?: "muted" | "alert";
}) {
  return (
    <div>
      <div className="eyebrow mb-1.5">{label}</div>
      <div
        className={`numerals text-2xl ${tone === "alert" ? "text-vermilion" : "text-ink"}`}
      >
        {value}
      </div>
    </div>
  );
}
