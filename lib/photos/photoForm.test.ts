import { describe, expect, it } from "vitest";
import { appendPhotoDetails } from "./photoForm";

const thumbnail = () => new File([new Uint8Array(20)], "shop_thumb.jpg", { type: "image/jpeg" });

describe("appendPhotoDetails", () => {
  it("sends the size, blur preview and (for admin uploads) the thumbnail file under the API's field names", () => {
    const form = new FormData();
    appendPhotoDetails(form, { width: 2400, height: 1600, thumbnail: thumbnail(), blurDataUrl: "data:image/jpeg;base64,AAAA" }, { withThumbnail: true });

    expect(form.get("width")).toBe("2400");
    expect(form.get("height")).toBe("1600");
    expect(form.get("blur_data_url")).toBe("data:image/jpeg;base64,AAAA");
    expect((form.get("thumbnail") as File).name).toBe("shop_thumb.jpg");
  });

  it("never sends an owner's thumbnail: the API wouldn't keep it", () => {
    const form = new FormData();
    appendPhotoDetails(form, { width: 2400, height: 1600, thumbnail: thumbnail(), blurDataUrl: "data:image/jpeg;base64,AAAA" }, { withThumbnail: false });
    expect([...form.keys()]).toEqual(["width", "height", "blur_data_url"]);
  });

  it("leaves out what the browser couldn't make, and everything when there are no details", () => {
    const form = new FormData();
    appendPhotoDetails(form, { width: 800, height: 600, thumbnail: null, blurDataUrl: null }, { withThumbnail: true });
    expect([...form.keys()]).toEqual(["width", "height"]);

    const empty = new FormData();
    appendPhotoDetails(empty, null, { withThumbnail: true });
    expect([...empty.keys()]).toEqual([]);
  });
});
