import { describe, expect, it } from "vitest";
import { videoProblem } from "./socialVideo";

const MB = 1024 * 1024;

describe("videoProblem", () => {
  it("takes MP4 and MOV up to 50 MB, and says what to do otherwise", () => {
    expect(videoProblem({ type: "video/mp4", size: 50 * MB })).toBeNull();
    expect(videoProblem({ type: "video/quicktime", size: MB })).toBeNull();
    expect(videoProblem({ type: "video/webm", size: MB })).toContain("MP4 or MOV");
    expect(videoProblem({ type: "video/mp4", size: 80 * MB })).toContain("80 MB");
  });
});
