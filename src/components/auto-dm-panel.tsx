"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";

export type AutoDmRecipientView = {
  id: string;
  xUsername: string;
  gateSentCount: number;
  linkSentAt: string | null;
  lastError: string | null;
};

type Props = {
  threadId: string;
  initial: {
    enabled: boolean;
    keywords: string[];
    gateMessage: string;
    linkMessage: string;
  } | null;
  stats: { gatedCount: number; linkCount: number };
  recipients: AutoDmRecipientView[];
};

export function AutoDmPanel({ threadId, initial, stats, recipients }: Props) {
  const { t } = useT();
  const router = useRouter();

  const [enabled, setEnabled] = useState(initial?.enabled ?? false);
  const [keywords, setKeywords] = useState((initial?.keywords ?? []).join(", "));
  const [gateMessage, setGateMessage] = useState(initial?.gateMessage ?? "");
  const [linkMessage, setLinkMessage] = useState(initial?.linkMessage ?? "");
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = await fetch(`/api/threads/${threadId}/auto-dm`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled,
        keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean),
        gateMessage,
        linkMessage,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? t("autoDm.error"));
      return;
    }
    setSaved(true);
    router.refresh();
  }

  async function runNow() {
    setRunning(true);
    setError(null);
    const res = await fetch(`/api/threads/${threadId}/auto-dm/run`, {
      method: "POST",
    });
    setRunning(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? t("autoDm.error"));
      return;
    }
    router.refresh();
  }

  return (
    <section className="mt-12 border-t border-rule pt-8 max-w-2xl">
      <div className="eyebrow mb-1">{t("autoDm.subtitle")}</div>
      <h2 className="font-display italic text-3xl text-ink-soft mb-6">
        {t("autoDm.title")}
      </h2>

      <label className="flex items-center gap-3 mb-6 cursor-pointer">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="accent-vermilion h-4 w-4"
        />
        <span className="text-ink">{t("autoDm.enable")}</span>
      </label>

      <label className="eyebrow block mb-2">{t("autoDm.keywords")}</label>
      <input
        type="text"
        value={keywords}
        onChange={(e) => setKeywords(e.target.value)}
        placeholder="thanks, link, شكرا"
        className="w-full bg-transparent border-b border-rule focus:border-ink transition-colors text-ink text-lg outline-none pb-2"
      />
      <p className="text-ink-muted text-xs mt-1 mb-6">{t("autoDm.keywordsHint")}</p>

      <label className="eyebrow block mb-2">{t("autoDm.gateMessage")}</label>
      <textarea
        value={gateMessage}
        onChange={(e) => setGateMessage(e.target.value)}
        rows={3}
        className="w-full bg-transparent border border-rule focus:border-ink transition-colors text-ink p-3 outline-none"
      />
      <p className="text-ink-muted text-xs mt-1 mb-6">{t("autoDm.gateHint")}</p>

      <label className="eyebrow block mb-2">{t("autoDm.linkMessage")}</label>
      <textarea
        value={linkMessage}
        onChange={(e) => setLinkMessage(e.target.value)}
        rows={3}
        className="w-full bg-transparent border border-rule focus:border-ink transition-colors text-ink p-3 outline-none"
      />
      <p className="text-ink-muted text-xs mt-1 mb-6">{t("autoDm.linkHint")}</p>

      {error && <p className="text-vermilion text-xs font-mono mb-4">{error}</p>}
      {saved && <p className="text-ink-muted text-xs font-mono mb-4">{t("autoDm.saved")}</p>}

      <div className="flex items-center gap-3 mb-10">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-3 bg-ink text-paper px-5 py-3 text-sm font-medium hover:bg-vermilion transition-colors disabled:opacity-40"
        >
          <span className="font-mono text-paper/55 text-[10px]">▶</span>
          {busy ? t("autoDm.saving") : t("autoDm.save")}
        </button>
        <button
          type="button"
          onClick={runNow}
          disabled={running || !initial?.enabled}
          className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink px-2 py-3 transition-colors disabled:opacity-40"
        >
          {running ? t("autoDm.running") : t("autoDm.runNow")}
        </button>
      </div>

      <div className="flex gap-10 mb-6">
        <div>
          <div className="numerals text-3xl text-ink">{stats.gatedCount}</div>
          <div className="eyebrow">{t("autoDm.gatedStat")}</div>
        </div>
        <div>
          <div className="numerals text-3xl text-ink">{stats.linkCount}</div>
          <div className="eyebrow">{t("autoDm.linkSentStat")}</div>
        </div>
      </div>

      <div className="eyebrow mb-2">{t("autoDm.recentRecipients")}</div>
      {recipients.length === 0 ? (
        <p className="text-ink-muted text-sm">{t("autoDm.noRecipients")}</p>
      ) : (
        <ul className="divide-y divide-rule border-t border-rule text-sm">
          {recipients.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2">
              <span className="text-ink-soft">@{r.xUsername}</span>
              <span className="eyebrow">
                {r.linkSentAt
                  ? `🔗 ${t("autoDm.linkSentStat")}`
                  : `🚪 ${t("autoDm.gatedStat")} ×${r.gateSentCount}`}
                {r.lastError ? " · ⚠" : ""}
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="text-ink-muted text-xs leading-relaxed mt-8 border-t border-rule pt-4">
        {t("autoDm.tosNote")}
      </p>
    </section>
  );
}
