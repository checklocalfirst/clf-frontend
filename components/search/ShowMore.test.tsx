// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import ShowMore from "./ShowMore";

it("shows one batch at a time, and no button once everything is out", () => {
  render(
    <ShowMore label="Show more">
      <p>one</p>
      <p>two</p>
    </ShowMore>
  );
  expect(screen.queryByText("two")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  expect(screen.getByText("two")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
