# Media Attachments (Pictures & Video) — Design

**Date:** 2026-05-29
**Project:** X Threads Manager

## Goal

Let users attach **images and video** to individual tweets in a thread: pick
files in the composer, preview them, add alt text, and have them stored with the
thread. Actual upload to x.com is **mocked** for now (no API keys); files are
stored on local disk and the real chunked-upload path is stubbed for later.

## Decisions (confirmed with user)

- **No X API keys yet** → store media locally, mock the upload to X (consistent
  with the rest of the app via `USE_MOCK_X`).
- Build order: **i18n first, then media**, so the media UI uses the translation
  system from the start (all media strings live in the dictionaries).

## Platform rules to mirror (x.com)
- Per **tweet**: up to **4 images**, OR exactly **1 video**, OR **1 GIF** — images
  and video/GIF cannot be mixed in the same tweet.
- Images: `jpeg`, `png`, `webp`, `gif` (animated gif treated as the "1 GIF" case).
  Limit ~5 MB each.
- Video: `mp4` (also accept `quicktime`/`.mov`). Local limit 100 MB (generous;
  real X limits apply only once keys exist).

## Data model
Reuse the **existing reserved `Tweet.mediaPaths String?`** column — no migration.
It stores a JSON array of media descriptors:
```jsonc
[{ "id": "uuid", "path": "/uploads/uuid.jpg", "type": "image",
   "mime": "image/jpeg", "name": "photo.jpg", "size": 12345, "altText": "" }]
```
`type` is `"image" | "video" | "gif"`, derived from mime. Empty/absent → no media.

Media travels **with the tweet payload** (not as separate rows). This matters
because the editor replaces a thread's tweets wholesale on save (deleteMany +
recreate); carrying descriptors in the payload keeps media intact across edits.

## Components / Structure

### `src/lib/media.ts`
- `MediaItem` type; `MAX_IMAGES = 4`, accepted-mime sets, size limits, ext map.
- `mediaTypeForMime(mime)`; `canAdd(existing, newType)` enforcing the
  images-XOR-video/gif + count rules (used client- and server-side).
- `parseMedia(json)` / `serializeMedia(items)` helpers for the `mediaPaths` column.

### `POST /api/uploads/route.ts` (auth required)
- Accepts `multipart/form-data` with one `file`.
- Validates mime + size; rejects with `badRequest` otherwise.
- Writes to `public/uploads/<uuid>.<ext>` (created with `fs.mkdir` recursive;
  filename via `crypto.randomUUID()`), returns the `MediaItem` descriptor.
- Files in `public/` are served by Next at `/uploads/...` (works in `dev` and
  `next start`, which is the only target — hosted deploy is out of scope).

### Validation (`src/lib/validation.ts`)
- Extend `tweetInputSchema` with optional `media: MediaItem[]` (zod schema for the
  descriptor; re-validate count/type rules). `createThread`/`updateThread` then
  persist `serializeMedia(tweet.media)` into `mediaPaths`.

### API thread routes
- On create/update, write each tweet's media JSON. On read, the existing includes
  already return `mediaPaths`; the client parses it.
- **Cleanup:** on thread `DELETE`, best-effort delete the referenced files. On
  `PATCH`, delete files dropped from the new set. (Orphan-proofing is bounded to
  these two paths; no background GC for MVP.)

### Composer UI
- **`TweetCard`**: an "attach" control (hidden `<input type=file multiple
  accept=...>`), a thumbnail strip (image `<img>` / video `<video>` previews),
  per-item **remove** and an **alt-text** input, plus inline limit/error messages.
  Disables the control when the tweet is at its media limit.
- **`thread-editor`**: extend the per-tweet `Item` with `media: MediaItem[]`;
  initialize from `mediaPaths` on edit; include `media` in the save payload;
  upload happens immediately on pick (calls `/api/uploads`, then stores the
  returned descriptor in state).

### Display elsewhere
- List rows (drafts/scheduled/posted, analytics): a small media badge, e.g.
  "📎 2" / a camera/film glyph, via a `mediaCount` derived field.
- Full media rendering lives in the composer/edit view for MVP.

### Posting
- `src/lib/x/mock.ts`: mock post ignores real upload (logs media count).
- `src/lib/x/post-thread.ts`: real path (behind `!isMockX`, untested until keys)
  will `uploadMedia` each file via `twitter-api-v2` and pass `media: { media_ids }`
  to `client.v2.tweet`. Structure it now; leave a clear marker that it's
  unverified without keys.

## i18n
All new strings (attach, remove, alt text placeholder, limit/error messages,
media badge) go through the dictionaries built in the i18n feature.

## Error handling
- Upload rejects (bad type/size/limit) → inline message in the TweetCard; nothing
  added to state.
- Missing/corrupt `mediaPaths` JSON → treated as no media (parse guarded).
- File write failure → 500 from the upload route; UI shows a generic error.

## Testing
- Unit (Vitest): `canAdd` rules (4 images, video XOR images, gif), `mediaTypeForMime`,
  `parseMedia`/`serializeMedia` round-trip incl. malformed input.
- Manual: attach 1–4 images to a tweet (5th blocked), attach a video (blocks images
  and vice-versa), add alt text, save draft, reopen → media persists; delete thread
  → files removed; post-now (mock) → succeeds with media present.

## Out of scope
- Real X media upload verification (needs paid API keys).
- Image processing (resize/transcode), client-side compression, EXIF stripping.
- Background orphaned-file garbage collection beyond delete/patch cleanup.
- Cloud/object storage (local disk only; hosted deploy already out of scope).
- Storing media as normalized rows (JSON-on-tweet is sufficient).
- Drag-to-reorder media within a tweet (attach order is kept).
