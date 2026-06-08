"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Masthead } from "@/components/Masthead";
import { TweetCard } from "@/components/tweet-card";
import { ScheduleDialog } from "@/components/schedule-dialog";
import { TWEET_LIMIT, tweetWeightedLength } from "@/lib/tweet-utils";
import { useT } from "@/lib/i18n/context";
import type { MediaItem } from "@/lib/media";

type Item = { key: string; text: string; media: MediaItem[] };
type Mode = "create" | "edit";

const pad = (n: number) => String(n).padStart(2, "0");

export function ThreadEditor({
  mode,
  threadId,
  initialTitle = "",
  initialTweets,
  initialMedia,
}: {
  mode: Mode;
  threadId?: string;
  initialTitle?: string;
  initialTweets?: string[];
  initialMedia?: MediaItem[][];
}) {
  const router = useRouter();
  const { t } = useT();
  const keyCounter = useRef(0);
  const makeItem = (text: string, media: MediaItem[] = []): Item => ({
    key: `t${keyCounter.current++}`,
    text,
    media,
  });

  const [title, setTitle] = useState(initialTitle);
  const [items, setItems] = useState<Item[]>(() =>
    (initialTweets && initialTweets.length ? initialTweets : [""]).map((text, i) =>
      makeItem(text, initialMedia?.[i] ?? []),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduleId, setScheduleId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const update = (key: string, text: string) =>
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, text } : it)));
  const setMedia = (key: string, media: MediaItem[]) =>
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, media } : it)));
  const remove = (key: string) =>
    setItems((prev) =>
      prev.length === 1 ? [makeItem("")] : prev.filter((it) => it.key !== key),
    );
  const add = () => setItems((prev) => [...prev, makeItem("")]);

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setItems((prev) => {
      const from = prev.findIndex((i) => i.key === active.id);
      const to = prev.findIndex((i) => i.key === over.id);
      return arrayMove(prev, from, to);
    });
  };

  const stats = useMemo(() => {
    const filled = items.filter((i) => i.text.trim().length > 0);
    const over = items.filter((i) => tweetWeightedLength(i.text) > TWEET_LIMIT)
      .length;
    const chars = items.reduce((s, i) => s + tweetWeightedLength(i.text), 0);
    return { filled: filled.length, over, chars };
  }, [items]);

  const canSave = stats.filled > 0 && stats.over === 0 && !saving;

  // Persist the current state (create or update) and resolve to the thread id,
  // or null on failure. Shared by "save draft" and "schedule".
  async function persist(): Promise<string | null> {
    const tweets = items
      .filter((i) => i.text.trim().length > 0)
      .map((i) => ({ text: i.text.trim(), media: i.media }));
    const payload = { title: title.trim() || undefined, tweets };

    const res = await fetch(
      mode === "create" ? "/api/threads" : `/api/threads/${threadId}`,
      {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) {
      setError(t("editor.couldNotSave"));
      return null;
    }
    if (mode === "create") {
      const body = await res.json();
      return body.thread.id as string;
    }
    return threadId ?? null;
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    const id = await persist();
    setSaving(false);
    if (!id) return;
    router.push("/drafts");
    router.refresh();
  }

  // Save first (scheduling needs a persisted thread), then open the picker.
  async function openSchedule() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    const id = await persist();
    setSaving(false);
    if (!id) return;
    setScheduleId(id);
  }

  return (
    <div className="px-12 lg:px-20 py-14 max-w-5xl">
      <Masthead
        section={mode === "create" ? t("editor.compose") : t("editor.revise")}
        meta={mode === "create" ? t("editor.metaCreate") : t("editor.metaEdit")}
        count={pad(stats.filled)}
        total={pad(items.length)}
        status={
          stats.over > 0
            ? { dot: "pending", label: t("editor.overLimitStatus", { n: stats.over }) }
            : { dot: "rest", label: t("editor.drafting") }
        }
      />

      <div className="pt-10 drift" style={{ animationDelay: "80ms" }}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("editor.titlePlaceholder")}
          className="w-full bg-transparent font-display italic text-3xl text-ink-soft outline-none placeholder:text-ink-muted/50 border-b border-transparent focus:border-rule transition-colors pb-2"
        />
      </div>

      <section className="py-10 drift" style={{ animationDelay: "120ms" }}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={items.map((i) => i.key)}
            strategy={verticalListSortingStrategy}
          >
            {items.map((it, i) => (
              <TweetCard
                key={it.key}
                id={it.key}
                index={i}
                total={items.length}
                value={it.text}
                media={it.media}
                onChange={(v) => update(it.key, v)}
                onMediaChange={(m) => setMedia(it.key, m)}
                onRemove={
                  items.length > 1 || it.text.length > 0 || it.media.length > 0
                    ? () => remove(it.key)
                    : undefined
                }
              />
            ))}
          </SortableContext>
        </DndContext>

        <button
          type="button"
          onClick={add}
          className="ms-[5rem] mt-2 inline-flex items-center gap-3 text-ink-muted hover:text-ink transition-colors group"
        >
          <span className="numerals text-xs">{pad(items.length + 1)}</span>
          <span className="block w-10 border-t border-rule group-hover:border-ink transition-colors" />
          <span className="eyebrow group-hover:text-ink transition-colors">{t("editor.addTweet")}</span>
        </button>
      </section>

      <footer
        className="border-t border-rule pt-6 flex flex-wrap items-end justify-between gap-6 drift"
        style={{ animationDelay: "240ms" }}
      >
        <div className="grid grid-cols-3 gap-10">
          <Stat label={t("editor.stat.tweets")} value={pad(stats.filled)} />
          <Stat label={t("editor.stat.characters")} value={String(stats.chars)} />
          <Stat
            label={t("editor.stat.overLimit")}
            value={pad(stats.over)}
            tone={stats.over > 0 ? "alert" : "muted"}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {error && (
            <span className="text-vermilion text-xs font-mono mr-2">{error}</span>
          )}
          <Link
            href="/drafts"
            className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink px-2 py-3 transition-colors"
          >
            {t("editor.cancel")}
          </Link>
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className="inline-flex items-center gap-2 border border-ink/80 px-5 py-3 text-sm font-medium hover:bg-ink hover:text-paper transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-ink"
          >
            {saving ? t("common.saving") : t("common.save")}
          </button>
          <button
            type="button"
            onClick={openSchedule}
            disabled={!canSave}
            title={canSave ? t("editor.scheduleHint") : t("editor.fixFirst")}
            className="inline-flex items-center gap-3 bg-ink text-paper px-5 py-3 text-sm font-medium hover:bg-vermilion transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-ink"
          >
            <span className="font-mono text-paper/55 text-[10px]">▶</span>
            {saving ? t("common.saving") : t("editor.schedule")}
          </button>
        </div>
      </footer>

      {scheduleId && (
        <ScheduleDialog
          threadId={scheduleId}
          onClose={() => setScheduleId(null)}
          onScheduled={() => {
            setScheduleId(null);
            router.push("/scheduled");
            router.refresh();
          }}
        />
      )}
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
