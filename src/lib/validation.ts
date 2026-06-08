import { z } from "zod";

/** Optional, trimmed thread title. */
const titleSchema = z.string().trim().max(200).optional();

/**
 * A single tweet as submitted from the composer. Text is trimmed and must be
 * non-empty. The 280-character limit is NOT enforced here on purpose: drafts
 * may exceed it and be fixed before scheduling. The limit is enforced when a
 * thread is scheduled/posted.
 */
const mediaItemSchema = z.object({
  id: z.string(),
  path: z.string(),
  type: z.enum(["image", "video", "gif"]),
  mime: z.string(),
  name: z.string(),
  size: z.number(),
  altText: z.string().default(""),
});

export const tweetInputSchema = z.object({
  text: z.string().trim().min(1, "Tweet cannot be empty"),
  media: z.array(mediaItemSchema).max(4).optional(),
});

export const createThreadSchema = z.object({
  title: titleSchema,
  tweets: z.array(tweetInputSchema).min(1, "A thread needs at least one tweet"),
});

export const updateThreadSchema = z.object({
  title: z.string().trim().max(200).nullish(),
  tweets: z.array(tweetInputSchema).min(1).optional(),
});

/** One thread as produced by an importer: a title plus raw tweet strings. */
const importThreadSchema = z.object({
  title: titleSchema,
  tweets: z.array(z.string().trim().min(1)).min(1),
});

export const importSchema = z.object({
  threads: z.array(importThreadSchema).min(1),
});

/**
 * Scheduling a thread requires an ISO 8601 instant (the composer sends UTC via
 * `Date.toISOString()`). It must be in the future; a small grace window absorbs
 * clock skew between the browser and the server.
 */
export const scheduleThreadSchema = z.object({
  scheduledAt: z
    .string()
    .datetime({ message: "Invalid date/time" })
    .refine(
      (iso) => new Date(iso).getTime() > Date.now() - 60_000,
      "Scheduled time must be in the future",
    ),
});

/**
 * An auto-DM rule as submitted from the config panel. Keywords are trimmed and
 * blanks dropped; at least one must remain. Messages are non-empty and capped
 * at X's 10,000-character DM limit.
 */
export const autoDmRuleSchema = z.object({
  enabled: z.boolean(),
  keywords: z
    .array(z.string().trim())
    .transform((arr) => arr.filter((k) => k.length > 0))
    .pipe(z.array(z.string().min(1)).min(1, "Add at least one keyword").max(20)),
  gateMessage: z.string().trim().min(1, "Gate message cannot be empty").max(10000),
  linkMessage: z.string().trim().min(1, "Link message cannot be empty").max(10000),
});

export type CreateThreadInput = z.infer<typeof createThreadSchema>;
export type UpdateThreadInput = z.infer<typeof updateThreadSchema>;
export type ImportInput = z.infer<typeof importSchema>;
export type ScheduleThreadInput = z.infer<typeof scheduleThreadSchema>;
export type AutoDmRuleInput = z.infer<typeof autoDmRuleSchema>;
