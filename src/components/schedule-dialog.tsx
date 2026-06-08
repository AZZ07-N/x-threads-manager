"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/context";

/** Format a Date as the value a <input type="datetime-local"> expects (local). */
function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(
    d.getHours(),
  )}:${p(d.getMinutes())}`;
}

type Props = {
  threadId: string;
  /** Pre-fill the picker (e.g. when rescheduling). Defaults to one hour out. */
  initial?: Date;
  onScheduled: () => void;
  onClose: () => void;
};

/**
 * Modal for picking a publish date/time. The datetime-local value is in the
 * user's local zone; we convert to a UTC ISO instant for the API. Storage is
 * UTC throughout — see the schedule route.
 */
export function ScheduleDialog({ threadId, initial, onScheduled, onClose }: Props) {
  const { t } = useT();
  const [value, setValue] = useState(() =>
    toLocalInput(initial ?? new Date(Date.now() + 60 * 60_000)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function confirm() {
    const when = new Date(value);
    if (Number.isNaN(when.getTime())) {
      setError(t("schedule.invalid"));
      return;
    }
    if (when.getTime() <= Date.now()) {
      setError(t("schedule.future"));
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/threads/${threadId}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scheduledAt: when.toISOString() }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setBusy(false);
      setError(body?.error ?? t("schedule.failed"));
      return;
    }
    onScheduled();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-6 drift"
      style={{ animationDelay: "0ms" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-md bg-paper border border-ink/80 shadow-2xl p-8">
        <div className="eyebrow mb-2">{t("schedule.eyebrow")}</div>
        <h2 className="font-display italic text-3xl text-ink-soft mb-1">
          {t("schedule.title")}
        </h2>
        <p className="text-ink-muted leading-relaxed text-sm mb-7">
          {t("schedule.body")}
        </p>

        <label className="eyebrow block mb-2">{t("schedule.dateTime")}</label>
        <input
          type="datetime-local"
          value={value}
          min={toLocalInput(new Date())}
          onChange={(e) => setValue(e.target.value)}
          className="w-full bg-transparent border-b border-rule focus:border-ink transition-colors text-ink text-lg outline-none pb-2 numerals"
        />

        {error && (
          <p className="text-vermilion text-xs font-mono mt-4">{error}</p>
        )}

        <div className="flex items-center justify-end gap-3 mt-8">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink px-2 py-3 transition-colors disabled:opacity-40"
          >
            {t("schedule.cancel")}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="inline-flex items-center gap-3 bg-ink text-paper px-5 py-3 text-sm font-medium hover:bg-vermilion transition-colors disabled:opacity-40"
          >
            <span className="font-mono text-paper/55 text-[10px]">▶</span>
            {busy ? t("schedule.scheduling") : t("schedule.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
