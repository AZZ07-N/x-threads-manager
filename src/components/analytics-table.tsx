"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";
import { formatNumber, formatDate } from "@/lib/i18n/format";

export type AnalyticsRow = {
  id: string;
  title: string | null;
  postedAt: string | null; // ISO
  tweetCount: number;
  impressions: number;
  likes: number;
  replies: number;
  reposts: number;
  bookmarks: number;
  refreshedAt: string | null; // ISO
};

type SortKey =
  | "postedAt"
  | "impressions"
  | "likes"
  | "replies"
  | "reposts"
  | "bookmarks"
  | "engagement";

const COLUMNS: SortKey[] = [
  "impressions",
  "likes",
  "replies",
  "reposts",
  "bookmarks",
  "engagement",
];

function engagement(r: AnalyticsRow): number {
  if (r.impressions <= 0) return 0;
  return (r.likes + r.replies + r.reposts + r.bookmarks) / r.impressions;
}

export function AnalyticsTable({ rows }: { rows: AnalyticsRow[] }) {
  const router = useRouter();
  const { t, locale } = useT();
  const [sort, setSort] = useState<SortKey>("impressions");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [refreshing, setRefreshing] = useState(false);

  const sorted = useMemo(() => {
    const val = (r: AnalyticsRow): number => {
      if (sort === "engagement") return engagement(r);
      if (sort === "postedAt") return r.postedAt ? Date.parse(r.postedAt) : 0;
      return r[sort];
    };
    return [...rows].sort((a, b) =>
      dir === "desc" ? val(b) - val(a) : val(a) - val(b),
    );
  }, [rows, sort, dir]);

  function toggle(key: SortKey) {
    if (key === sort) setDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSort(key);
      setDir("desc");
    }
  }

  async function refreshAll() {
    setRefreshing(true);
    await Promise.all(
      rows.map((r) =>
        fetch(`/api/threads/${r.id}/metrics`, { method: "POST" }).catch(
          () => null,
        ),
      ),
    );
    setRefreshing(false);
    router.refresh();
  }

  const arrow = (key: SortKey) =>
    key === sort ? (dir === "desc" ? "↓" : "↑") : "";

  return (
    <div>
      <div className="flex justify-end mb-4">
        <button
          type="button"
          onClick={refreshAll}
          disabled={refreshing}
          className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-vermilion transition-colors disabled:opacity-40"
        >
          {refreshing ? t("analytics.refreshing") : t("analytics.refresh")}
        </button>
      </div>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-y border-rule">
            <th className="text-start py-3 pe-4 eyebrow font-normal">
              {t("analytics.col.thread")}
            </th>
            {COLUMNS.map((c) => (
              <th
                key={c}
                className="text-end py-3 px-3 eyebrow font-normal whitespace-nowrap"
              >
                <button
                  type="button"
                  onClick={() => toggle(c)}
                  className="hover:text-ink transition-colors"
                >
                  {t(`analytics.col.${c}`)}{" "}
                  <span className="text-vermilion">{arrow(c)}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {sorted.map((r) => {
            const eng = engagement(r);
            return (
              <tr key={r.id} className="group">
                <td className="py-4 pe-4 align-top max-w-xs">
                  <Link
                    href={`/threads/${r.id}`}
                    className="font-display text-lg text-ink-soft group-hover:text-vermilion transition-colors block truncate"
                  >
                    {r.title || t("common.untitled")}
                  </Link>
                  <div className="eyebrow mt-1 flex gap-3">
                    <span>
                      {r.tweetCount} {t("analytics.tw")}
                    </span>
                    <span>
                      {r.postedAt
                        ? formatDate(new Date(r.postedAt), "d MMM yyyy", locale)
                        : "—"}
                    </span>
                  </div>
                </td>
                <Cell value={formatNumber(r.impressions, locale)} />
                <Cell value={formatNumber(r.likes, locale)} />
                <Cell value={formatNumber(r.replies, locale)} />
                <Cell value={formatNumber(r.reposts, locale)} />
                <Cell value={formatNumber(r.bookmarks, locale)} />
                <Cell value={`${(eng * 100).toFixed(2)}%`} strong />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Cell({ value, strong = false }: { value: string; strong?: boolean }) {
  return (
    <td
      className={`py-4 px-3 text-end numerals tabular-nums whitespace-nowrap ${
        strong ? "text-ink" : "text-ink-muted"
      }`}
    >
      {value}
    </td>
  );
}
