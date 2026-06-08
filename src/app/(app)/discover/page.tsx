"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";
import type { DiscoverCandidate } from "@/lib/discover/pipeline";

const TWEET_LIMIT = 280;

export default function DiscoverPage() {
  const { t } = useT();
  const router = useRouter();

  const [scanning, setScanning] = useState(false);
  const [candidates, setCandidates] = useState<DiscoverCandidate[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [active, setActive] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function scan() {
    setScanning(true);
    setError(null);
    const res = await fetch("/api/discover/scan", { method: "POST" });
    setScanning(false);
    if (!res.ok) {
      setError(t("discover.failed"));
      return;
    }
    const body = (await res.json()) as { candidates: DiscoverCandidate[] };
    setCandidates(body.candidates);
    setSelected(new Set(body.candidates.map((_, i) => i)));
    setActive(0);
  }

  function toggle(i: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  const selectedTweetCount = useMemo(() => {
    if (!candidates) return 0;
    let n = 0;
    for (const i of selected) n += candidates[i].translatedTweets.length + 1;
    return n;
  }, [candidates, selected]);

  async function addDrafts() {
    if (!candidates || selected.size === 0 || saving) return;
    setSaving(true);
    setError(null);
    const chosen = [...selected].map((i) => candidates[i]);
    const res = await fetch("/api/threads/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        threads: chosen.map((c) => ({
          title: c.trendName,
          tweets: [...c.translatedTweets, c.attributionLine],
        })),
      }),
    });
    if (!res.ok) {
      setSaving(false);
      setError(t("discover.saveFailed"));
      return;
    }
    router.push("/drafts");
    router.refresh();
  }

  const activeCandidate =
    candidates && candidates.length > 0 ? candidates[active] : null;

  return (
    <div className="px-12 lg:px-20 py-14 max-w-5xl">
      <div className="flex items-baseline justify-between border-b border-rule pb-4 mb-8">
        <div>
          <div className="eyebrow mb-1">{t("discover.meta")}</div>
          <h1 className="font-display text-4xl text-ink">{t("discover.section")}</h1>
        </div>
        <div className="eyebrow">
          {scanning
            ? t("discover.scanning")
            : candidates
              ? t("discover.ready")
              : t("discover.idle")}
        </div>
      </div>

      <p className="text-ink-muted text-xs leading-relaxed mb-6">
        {t("discover.mockNote")}
      </p>

      <div className="mb-8">
        <button
          type="button"
          onClick={scan}
          disabled={scanning}
          className="inline-flex items-center gap-3 bg-ink text-paper px-5 py-3 text-sm font-medium hover:bg-vermilion transition-colors disabled:opacity-40"
        >
          <span className="font-mono text-paper/55 text-[10px]">▶</span>
          {scanning
            ? t("discover.scanning")
            : candidates
              ? t("discover.rescan")
              : t("discover.scan")}
        </button>
      </div>

      {error && <p className="text-vermilion text-xs font-mono mb-4">{error}</p>}

      {candidates && candidates.length === 0 && (
        <div className="border border-rule p-8 text-center">
          <div className="font-display text-2xl text-ink-soft mb-1">
            {t("discover.nothingTitle")}
          </div>
          <p className="text-ink-muted text-sm">{t("discover.nothingBody")}</p>
        </div>
      )}

      {candidates && candidates.length > 0 && (
        <>
          <div className="grid lg:grid-cols-2 gap-px bg-rule border border-rule">
            <div className="bg-paper">
              <ul className="divide-y divide-rule">
                {candidates.map((c, i) => (
                  <li key={i}>
                    <div
                      className={`flex items-center gap-3 p-4 cursor-pointer ${
                        i === active ? "bg-paper-fold/60" : ""
                      }`}
                      onClick={() => setActive(i)}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(i)}
                        onChange={() => toggle(i)}
                        onClick={(e) => e.stopPropagation()}
                        className="accent-vermilion h-4 w-4 shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-display text-lg text-ink block truncate">
                          {c.trendName}
                        </span>
                        <span className="eyebrow">@{c.source.handle}</span>
                      </span>
                      <span className="numerals text-xs text-ink-muted shrink-0">
                        {c.tweetVolume?.toLocaleString() ?? "—"}
                      </span>
                      <a
                        href={c.source.tweetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-ink-muted hover:text-vermilion shrink-0"
                      >
                        ↗
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-paper p-5">
              <div className="eyebrow mb-3">{t("discover.preview")}</div>
              {activeCandidate ? (
                <ol className="space-y-3">
                  {[
                    ...activeCandidate.translatedTweets,
                    activeCandidate.attributionLine,
                  ].map((tw, j) => (
                    <li key={j} className="border-b border-rule pb-3">
                      <p
                        className="text-ink leading-relaxed whitespace-pre-wrap"
                        dir="auto"
                      >
                        {tw}
                      </p>
                      <span
                        className={`numerals text-[10px] ${
                          tw.length > TWEET_LIMIT ? "text-vermilion" : "text-ink-muted"
                        }`}
                      >
                        {tw.length}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-ink-muted text-sm">{t("discover.selectPrompt")}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between mt-8">
            <div className="flex gap-8">
              <div>
                <div className="numerals text-2xl text-ink">{candidates.length}</div>
                <div className="eyebrow">{t("discover.stat.found")}</div>
              </div>
              <div>
                <div className="numerals text-2xl text-ink">{selected.size}</div>
                <div className="eyebrow">{t("discover.stat.selected")}</div>
              </div>
              <div>
                <div className="numerals text-2xl text-ink">{selectedTweetCount}</div>
                <div className="eyebrow">{t("discover.stat.tweets")}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={addDrafts}
              disabled={selected.size === 0 || saving}
              className="inline-flex items-center gap-3 bg-ink text-paper px-5 py-3 text-sm font-medium hover:bg-vermilion transition-colors disabled:opacity-40"
            >
              <span className="font-mono text-paper/55 text-[10px]">▶</span>
              {saving ? t("discover.saving") : t("discover.add", { n: selected.size })}
            </button>
          </div>

          <p className="text-ink-muted text-xs leading-relaxed mt-6 border-t border-rule pt-4">
            {t("discover.tosNote")}
          </p>
        </>
      )}
    </div>
  );
}
