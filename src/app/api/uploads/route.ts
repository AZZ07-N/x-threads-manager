import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { badRequest, getSessionUserId, unauthorized } from "@/lib/api";
import {
  mediaTypeForMime,
  maxBytesFor,
  MIME_EXT,
  type MediaItem,
} from "@/lib/media";

// POST /api/uploads — accept one file (multipart), store under public/uploads,
// and return a MediaItem descriptor. Auth required.
export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return unauthorized();

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return badRequest("No file");

  const type = mediaTypeForMime(file.type);
  if (!type) return badRequest("Unsupported file type");
  if (file.size > maxBytesFor(type)) return badRequest("File is too large");

  const id = randomUUID();
  const ext = MIME_EXT[file.type];
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, `${id}.${ext}`),
    Buffer.from(await file.arrayBuffer()),
  );

  const item: MediaItem = {
    id,
    path: `/uploads/${id}.${ext}`,
    type,
    mime: file.type,
    name: file.name,
    size: file.size,
    altText: "",
  };
  return Response.json({ media: item }, { status: 201 });
}
