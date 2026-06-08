"use client";

import { useT } from "@/lib/i18n/context";

type Props = {
  section: string;
  meta: string;
  count: string;
  total: string;
  status?: { dot: "live" | "pending" | "rest"; label: string };
};

const dotColor = {
  live: "text-emerald-700",
  pending: "text-vermilion",
  rest: "text-ink-muted",
};

export function Masthead({ section, meta, count, total, status }: Props) {
  const { t } = useT();
  const s = status ?? { dot: "pending" as const, label: "" };
  return (
    <header className="drift">
      <div className="flex items-baseline justify-between gap-6 mb-6">
        <div className="eyebrow">{t("masthead.issue")}</div>
        <div className="eyebrow flex items-center gap-2">
          <span className={`beacon ${dotColor[s.dot]}`}>●</span> {s.label}
        </div>
      </div>
      <div className="flex items-end justify-between gap-6 border-b border-ink pb-5">
        <h2 className="font-display text-[5rem] md:text-[6rem] leading-[0.9] tracking-tight italic font-light">
          {section}
          <span className="text-vermilion not-italic font-medium">.</span>
        </h2>
        <div className="text-end shrink-0">
          <div className="numerals text-3xl">
            <span className="text-ink">{count}</span>
            <span className="text-ink-muted">/{total}</span>
          </div>
          <div className="eyebrow mt-2 max-w-[14rem]">{meta}</div>
        </div>
      </div>
    </header>
  );
}
