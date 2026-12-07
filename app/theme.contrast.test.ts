// Terracotta with text on or in it must meet WCAG AA for normal-size text (4.5:1).
// The design's #bc6239 doesn't (4.25:1 with white), so pages use the theme's
// terracotta-ink and terracotta-hover (app/globals.css) instead.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const css = readFileSync(join(__dirname, "globals.css"), "utf8");

function token(name: string): string {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i"));
  if (!match) throw new Error(`--color-${name} is missing from app/globals.css`);
  return match[1];
}

/** WCAG 2 contrast ratio between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("terracotta", () => {
  it.each(["terracotta-ink", "terracotta-hover"])("%s meets AA with white and cream text", (name) => {
    expect(contrast(token(name), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(name), "#faf6e9")).toBeGreaterThanOrEqual(4.5);
  });

  it("hover is darker than the base", () => {
    expect(contrast(token("terracotta-hover"), "#ffffff")).toBeGreaterThan(contrast(token("terracotta-ink"), "#ffffff"));
  });

  it("no page or component uses the design's #bc6239 (under AA with text)", () => {
    const offenders = ["app", "components"]
      .flatMap((dir) => sourceFiles(join(ROOT, dir)))
      .filter((file) => /#bc6239/i.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
