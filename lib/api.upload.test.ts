// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "./api";

/** Just enough XMLHttpRequest to drive apiFetch's upload path by hand. */
class FakeXHR {
  static last: FakeXHR;
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
    onprogress: null,
  };
  method = "";
  url = "";
  headers: Record<string, string> = {};
  body: unknown = null;
  status = 0;
  statusText = "";
  responseText = "";
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name.toLowerCase()] = value;
  }
  send(body: unknown) {
    this.body = body;
    FakeXHR.last = this;
  }
  abort() {
    this.onabort?.();
  }
  respond(status: number, json: unknown) {
    this.status = status;
    this.responseText = JSON.stringify(json);
    this.onload?.();
  }
}

// A successful upload also asks the website to rebuild the listing page, with fetch.
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("XMLHttpRequest", FakeXHR);
  fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function upload(onUploadProgress = vi.fn()) {
  const form = new FormData();
  form.append("photo", new File(["x"], "a.jpg", { type: "image/jpeg" }));
  const promise = apiFetch<{ photo: { id: number } }>("/businesses/acme/photos", {
    method: "POST",
    token: "owner-token",
    body: form,
    onUploadProgress,
  });
  return { promise, form, onUploadProgress };
}

describe("apiFetch with onUploadProgress", () => {
  it("reports progress and unwraps the success envelope", async () => {
    const { promise, form, onUploadProgress } = upload();
    const xhr = FakeXHR.last;
    expect(xhr.method).toBe("POST");
    expect(xhr.url).toBe("/businesses/acme/photos");
    expect(xhr.body).toBe(form);
    expect(xhr.headers.authorization).toBe("Bearer owner-token");
    // The browser must set the multipart boundary itself.
    expect(xhr.headers["content-type"]).toBeUndefined();

    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 });
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 100, total: 100 });
    expect(onUploadProgress.mock.calls).toEqual([[0.25], [1]]);

    xhr.respond(201, { success: true, data: { photo: { id: 7 } } });
    await expect(promise).resolves.toEqual({ photo: { id: 7 } });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/revalidate", expect.objectContaining({ body: '{"slug":"acme"}' }));
  });

  it("turns an error response into the usual ApiError", async () => {
    const { promise } = upload();
    FakeXHR.last.respond(400, {
      success: false,
      error: "Please check the highlighted fields.",
      code: "VALIDATION_FAILED",
      fields: { photo: "Upload a JPEG, PNG or WebP photo." },
    });
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fields).toEqual({ photo: "Upload a JPEG, PNG or WebP photo." });
  });

  it("reports a dropped connection as a network error", async () => {
    const { promise } = upload();
    FakeXHR.last.onerror?.();
    await expect(promise).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });
});
