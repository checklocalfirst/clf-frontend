// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ScriptLine from "./ScriptLine";

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
afterEach(cleanup);

it("draws a clearer colon and still reads the same out loud", () => {
  const { container } = render(
    <ScriptLine>
      Fun fact: it&apos;s at <a href="/x">The Shop</a>.
    </ScriptLine>,
  );
  expect(container.textContent).toBe("Fun fact: it's at The Shop.");
  expect(container.querySelectorAll("svg")).toHaveLength(1);
});

it("leaves a line without a colon alone", () => {
  const { container } = render(<ScriptLine>We will.</ScriptLine>);
  expect(container.textContent).toBe("We will.");
  expect(container.querySelector("svg")).toBeNull();
});
