"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ScheduleDialog } from "@/components/schedule-dialog";
import { useT } from "@/lib/i18n/context";
import type { TFunc } from "@/lib/i18n/translate";

export type ScheduledRow = {
  id: string;
  title: string | null;
  preview: string;
  tweetCount: number;
  mediaCount?: number;
  /** ISO 8601 UTC instant. */
  scheduledAt: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Localized countdown label for a target instant. */
function countdown(targetMs: number, nowMs: number, t: TFunc): string {
  const diff = targetMs - nowMs;
  const overdue = diff < 0;
  let s = Math.floor(Math.abs(diff) / 1000);
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);

  if (!overdue && d === 0 && h === 0 && m === 0) return t("scheduled.countdown.dueNow");
  const body = d > 0 ? `${d}d ${pad(h)}h` : h > 0 ? `${h}h ${pad(m)}m` : `${m}m`;
  return overdue
    ? t("scheduled.countdown.overdue", { body })
    : t("scheduled.countdown.inPrefix", { body });
}

export function ScheduledList({ rows }: { rows: ScheduledRow[] }) {
  const router = useRouter();
  const { t } = useT();
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [reschedule, setReschedule] = useState<ScheduledRow | null>(null);

  // Tick the countdowns once a second.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  async function postNow(id: string) {
    if (!confirm(t("scheduled.confirmPostNow"))) return;
    setBusy(id);
    const res = await fetch(`/api/threads/${id}/post-now`, { method: "POST" });
    setBusy(null);
    if (res.ok) router.refresh();
    else {
      const body = await res.json().catch(() => null);
      alert(body?.error ?? t("scheduled.postFailed"));
    }
  }

  async function unschedule(id: string) {
    setBusy(id);
    const res = await fetch(`/api/threads/${id}/schedule`, { method: "DELETE" });
    setBusy(null);
    if (res.ok) router.refresh();
  }

  return (
    <>
      <ol className="divide-y divide-rule border-t border-rule">
        {rows.map((row, i) => {
          const target = new Date(row.scheduledAt).getTime();
          const label = countdown(target, now, t);
          const overdue = target - now < 0;
          return (
            <li
              key={row.id}
              className="group grid grid-cols-[3rem_1fr_auto] gap-5 py-6 items-start"
            >
              <div className="numerals text-xs text-ink-muted pt-1">
                {pad(i + 1)}
              </div>

              <div className="min-w-0">
                <Link href={`/threads/${row.id}`} className="block">
                  <div className="font-display text-xl text-ink-soft group-hover:text-vermilion transition-colors truncate">
                    {row.title || "Untitled thread"}
                  </div>
                  <p className="text-ink-muted leading-relaxed mt-1 line-clamp-2">
                    {row.preview}
                  </p>
                </Link>
                <div className="eyebrow mt-3 flex flex-wrap gap-5 items-center">
                  <span>{t("common.tweets", { n: row.tweetCount })}</span>
                  {row.mediaCount ? (
                    <span className="text-ink-muted">📎 {row.mediaCount}</span>
                  ) : null}
                  <span
                    className={`numerals ${overdue ? "text-vermilion" : "text-ink"}`}
                  >
                    {label}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => postNow(row.id)}
                  disabled={busy === row.id}
                  className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-vermilion transition-colors disabled:opacity-40"
                >
                  {busy === row.id ? t("common.deleting") : t("scheduled.postNow")}
                </button>
                <button
                  type="button"
                  onClick={() => setReschedule(row)}
                  disabled={busy === row.id}
                  className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink transition-colors disabled:opacity-40"
                >
                  {t("scheduled.reschedule")}
                </button>
                <button
                  type="button"
                  onClick={() => unschedule(row.id)}
                  disabled={busy === row.id}
                  className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink transition-colors disabled:opacity-40"
                >
                  {t("scheduled.unschedule")}
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {reschedule && (
        <ScheduleDialog
          threadId={reschedule.id}
          initial={new Date(reschedule.scheduledAt)}
          onClose={() => setReschedule(null)}
          onScheduled={() => {
            setReschedule(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
