// Media attachment model + rules, shared by the upload route, validation, and
// the composer UI. Mirrors x.com's per-tweet constraints.
export type MediaType = "image" | "video" | "gif";

export type MediaItem = {
  id: string;
  path: string; // e.g. "/uploads/<uuid>.jpg" (served from public/)
  type: MediaType;
  mime: string;
  name: string;
  size: number;
  altText: string;
};

export const MAX_IMAGES = 4;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

/** accept attribute for the file input. */
export const ACCEPT = Object.keys(MIME_EXT).join(",");

export function mediaTypeForMime(mime: string): MediaType | null {
  if (mime === "image/gif") return "gif";
  if (mime.startsWith("image/") && mime in MIME_EXT) return "image";
  if (mime.startsWith("video/") && mime in MIME_EXT) return "video";
  return null;
}

export function maxBytesFor(type: MediaType): number {
  return type === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
}

// x.com rule: up to 4 images, OR exactly one video/gif, never mixed.
export function canAdd(existing: MediaItem[], adding: MediaType): boolean {
  if (existing.some((m) => m.type === "video" || m.type === "gif")) return false;
  if (adding === "video" || adding === "gif") return existing.length === 0;
  return existing.filter((m) => m.type === "image").length < MAX_IMAGES;
}

export function serializeMedia(items: MediaItem[]): string | null {
  return items.length ? JSON.stringify(items) : null;
}

export function parseMedia(json: string | null | undefined): MediaItem[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? (v as MediaItem[]) : [];
  } catch {
    return [];
  }
}
