import { describe, it, expect } from "vitest";
import {
  mediaTypeForMime,
  canAdd,
  parseMedia,
  serializeMedia,
  MAX_IMAGES,
  type MediaItem,
} from "./media";

const img = (id: string): MediaItem => ({
  id,
  path: `/uploads/${id}.jpg`,
  type: "image",
  mime: "image/jpeg",
  name: "a.jpg",
  size: 10,
  altText: "",
});
const vid: MediaItem = {
  id: "v",
  path: "/uploads/v.mp4",
  type: "video",
  mime: "video/mp4",
  name: "v.mp4",
  size: 99,
  altText: "",
};

describe("media", () => {
  it("maps mime to type", () => {
    expect(mediaTypeForMime("image/png")).toBe("image");
    expect(mediaTypeForMime("image/gif")).toBe("gif");
    expect(mediaTypeForMime("video/mp4")).toBe("video");
    expect(mediaTypeForMime("text/plain")).toBeNull();
  });
  it("allows up to 4 images then blocks", () => {
    const four = [img("1"), img("2"), img("3"), img("4")];
    expect(canAdd([img("1")], "image")).toBe(true);
    expect(canAdd(four, "image")).toBe(false);
    expect(four.length).toBe(MAX_IMAGES);
  });
  it("blocks mixing video with images and vice versa", () => {
    expect(canAdd([img("1")], "video")).toBe(false);
    expect(canAdd([vid], "image")).toBe(false);
    expect(canAdd([vid], "video")).toBe(false);
  });
  it("round-trips json and tolerates garbage", () => {
    const items = [img("1")];
    expect(parseMedia(serializeMedia(items))).toEqual(items);
    expect(parseMedia(null)).toEqual([]);
    expect(parseMedia("not json")).toEqual([]);
  });
});
