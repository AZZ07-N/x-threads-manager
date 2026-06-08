"use client";

import { useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { TWEET_LIMIT, tweetWeightedLength } from "@/lib/tweet-utils";
import { useT } from "@/lib/i18n/context";
import {
  ACCEPT,
  canAdd,
  maxBytesFor,
  mediaTypeForMime,
  type MediaItem,
} from "@/lib/media";

type Props = {
  id: string;
  index: number;
  total: number;
  value: string;
  media: MediaItem[];
  onChange: (v: string) => void;
  onMediaChange: (m: MediaItem[]) => void;
  onRemove?: () => void;
};

const pad = (n: number) => String(n).padStart(2, "0");

export function TweetCard({
  id,
  index,
  total,
  value,
  media,
  onChange,
  onMediaChange,
  onRemove,
}: Props) {
  const { t } = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, [value]);

  const len = tweetWeightedLength(value);
  const over = len > TWEET_LIMIT;

  async function onPick(files: FileList | null) {
    if (!files) return;
    setErr(null);
    setBusy(true);
    let next = [...media];
    for (const file of Array.from(files)) {
      const ty = mediaTypeForMime(file.type);
      if (!ty) {
        setErr(t("media.badType"));
        continue;
      }
      if (!canAdd(next, ty)) {
        setErr(ty === "image" ? t("media.limitImages") : t("media.videoOrImages"));
        continue;
      }
      if (file.size > maxBytesFor(ty)) {
        setErr(t("media.tooLarge"));
        continue;
      }
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      if (!res.ok) {
        setErr(t("media.uploadFailed"));
        continue;
      }
      const { media: item } = await res.json();
      next = [...next, item as MediaItem];
    }
    setBusy(false);
    onMediaChange(next);
    if (fileRef.current) fileRef.current.value = "";
  }

  function updateAlt(itemId: string, altText: string) {
    onMediaChange(media.map((m) => (m.id === itemId ? { ...m, altText } : m)));
  }
  function removeMedia(itemId: string) {
    onMediaChange(media.filter((m) => m.id !== itemId));
  }

  const hasVideo = media.some((m) => m.type === "video" || m.type === "gif");
  const atLimit = hasVideo || media.filter((m) => m.type === "image").length >= 4;

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-[5rem_1fr] gap-6 group ${
        isDragging ? "opacity-60" : ""
      }`}
    >
      <aside className="relative pt-2 flex flex-col items-start gap-2">
        <button
          type="button"
          className="numerals text-xs text-ink-muted cursor-grab active:cursor-grabbing touch-none select-none hover:text-ink transition-colors"
          aria-label="Drag to reorder"
          {...attributes}
          {...listeners}
        >
          {pad(index + 1)}
          <span className="text-rule"> / {pad(total)}</span>
        </button>
        <div className="absolute start-2 top-12 bottom-0 w-px bg-rule group-last:hidden" />
      </aside>

      <div>
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          placeholder={index === 0 ? t("editor.openingPlaceholder") : t("editor.continuePlaceholder")}
          className="w-full resize-none bg-transparent text-ink text-[1.25rem] leading-[1.55] font-sans outline-none placeholder:text-ink-muted/55 border-b border-rule focus:border-ink transition-colors pb-3"
        />

        {media.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {media.map((m) => (
              <figure
                key={m.id}
                className="relative border border-rule bg-surface p-2"
              >
                {m.type === "video" ? (
                  <video
                    src={m.path}
                    controls
                    className="w-full h-36 object-cover bg-ink/5"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.path}
                    alt={m.altText || m.name}
                    className="w-full h-36 object-cover bg-ink/5"
                  />
                )}
                <button
                  type="button"
                  onClick={() => removeMedia(m.id)}
                  className="absolute top-3 end-3 bg-ink/80 text-paper w-6 h-6 grid place-items-center text-xs hover:bg-vermilion transition-colors"
                  aria-label={t("media.remove")}
                >
                  ✕
                </button>
                <input
                  value={m.altText}
                  onChange={(e) => updateAlt(m.id, e.target.value)}
                  placeholder={t("media.altPlaceholder")}
                  aria-label={t("media.alt")}
                  className="w-full mt-2 bg-transparent text-xs text-ink-muted outline-none border-b border-transparent focus:border-rule transition-colors py-1"
                />
              </figure>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-4 mt-3 mb-10">
          <div
            className={`numerals text-xs tracking-wide ${
              over ? "text-vermilion" : "text-ink-muted"
            }`}
          >
            {len}
            <span className="text-rule">/{TWEET_LIMIT}</span>
            {over && (
              <span className="ms-2 uppercase tracking-[0.18em] text-[10px]">
                {t("editor.exceeds")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            {err && (
              <span className="text-vermilion text-[11px] font-mono">{err}</span>
            )}
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPT}
              multiple
              hidden
              onChange={(e) => onPick(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy || atLimit}
              className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-ink transition-colors disabled:opacity-40"
            >
              {busy ? t("media.uploading") : `📎 ${t("media.addPhotos")}`}
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="font-mono text-[11px] tracking-[0.2em] uppercase text-ink-muted hover:text-vermilion transition-colors"
              >
                {t("editor.remove")}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
