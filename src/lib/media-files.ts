import { unlink } from "node:fs/promises";
import path from "node:path";
import { parseMedia } from "@/lib/media";

const root = (p: string) => path.join(process.cwd(), "public", p);

/** Best-effort delete of the files referenced by the given mediaPaths JSON. */
export async function deleteMediaFiles(mediaJsons: (string | null)[]) {
  const paths = mediaJsons.flatMap((j) => parseMedia(j).map((m) => m.path));
  await deletePaths(paths);
}

/** Best-effort delete of specific stored media paths (e.g. "/uploads/x.jpg"). */
export async function deletePaths(paths: string[]) {
  await Promise.all(paths.map((p) => unlink(root(p)).catch(() => {})));
}
