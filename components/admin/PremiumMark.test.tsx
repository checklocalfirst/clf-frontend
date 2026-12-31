// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import PremiumMark, { PremiumProvider } from "./PremiumMark";

const mocks = vi.hoisted(() => ({ data: null as { id: number; slug: string }[] | null }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: mocks.data, refetch: vi.fn() }) }));

afterEach(cleanup);

function show() {
  render(
    <PremiumProvider>
      <p data-testid="by-id">Elm Books<PremiumMark id={3} /></p>
      <p data-testid="by-slug">Elm Books<PremiumMark slug="elm-books" /></p>
      <p data-testid="basic">Basin Bikes<PremiumMark id={4} slug="basin-bikes" /></p>
    </PremiumProvider>
  );
  return (id: string) => screen.getByTestId(id).textContent;
}

describe("PremiumMark", () => {
  it("marks Premium businesses by id or slug, and leaves Basic ones plain", () => {
    mocks.data = [{ id: 3, slug: "elm-books" }];
    const text = show();
    expect(text("by-id")).toBe("Elm Books ★ Premium");
    expect(text("by-slug")).toBe("Elm Books ★ Premium");
    expect(text("basic")).toBe("Basin Bikes");
  });

  it("leaves every mark off when the list hasn't loaded", () => {
    mocks.data = null;
    expect(show()("by-id")).toBe("Elm Books");
  });
});
