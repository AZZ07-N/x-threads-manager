"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";

export type ThreadRow = {
  id: string;
  title: string | null;
  preview: string;
  tweetCount: number;
  metaLabel: string;
  metaValue: string;
  mediaCount?: number;
};

const pad = (n: number) => String(n).padStart(2, "0");

export function ThreadList({ rows }: { rows: ThreadRow[] }) {
  const router = useRouter();
  const { t } = useT();
  const [busy, setBusy] = useState<string | null>(null);

  async function remove(id: string) {
    if (!confirm(t("common.confirmDelete"))) return;
    setBusy(id);
    const res = await fetch(`/api/threads/${id}`, { method: "DELETE" });
    setBusy(null);
    if (res.ok) router.refresh();
  }

  return (
    <ol className="divide-y divide-rule border-t border-rule">
      {rows.map((row, i) => (
        <li key={row.id} className="group grid grid-cols-[3rem_1fr_auto] gap-5 py-6 items-start">
          <div className="numerals text-xs text-ink-muted pt-1">{pad(i + 1)}</div>

          <Link href={`/threads/${row.id}`} className="min-w-0 block">
            <div className="font-display text-xl text-ink-soft group-hover:text-vermilion transition-colors truncate">
              {row.title || "Untitled thread"}
            </div>
            <p className="text-ink-muted leading-relaxed mt-1 line-clamp-2">
              {row.preview}
            </p>
            <div className="eyebrow mt-3 flex gap-5">
              <span>{t("common.tweets", { n: row.tweetCount })}</span>
              {row.mediaCount ? (
                <span className="text-ink-muted">📎 {row.mediaCount}</span>
              ) : null}
              <span>
                {row.metaLabel} <span className="text-ink">{row.metaValue}</span>
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3 pt-1">
            <Link
              href={`/threads/${row.id}`}
              className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink transition-colors"
            >
              {t("common.edit")}
            </Link>
            <button
              type="button"
              onClick={() => remove(row.id)}
              disabled={busy === row.id}
              className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-vermilion transition-colors disabled:opacity-40"
            >
              {busy === row.id ? t("common.deleting") : t("common.delete")}
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}
