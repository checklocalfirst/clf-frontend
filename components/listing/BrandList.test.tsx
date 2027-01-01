// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EMPTY_BRANDS } from "@/lib/listing/brandList";
import BrandList from "./BrandList";

afterEach(cleanup);

function Page() {
  const [names, setNames] = useState(EMPTY_BRANDS);
  return <BrandList value={names} onChange={setNames} />;
}

function choose(name: string, text: string) {
  const file = new File([text], name);
  // jsdom's File has no arrayBuffer().
  Object.defineProperty(file, "arrayBuffer", { value: async () => new TextEncoder().encode(text).buffer });
  fireEvent.change(screen.getByLabelText("Your list as a file"), { target: { files: [file] } });
}

it("shows the names from a file, and lets one be taken off or another column be picked", async () => {
  render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Add my brands" }));
  choose("products.csv", "Title,Vendor\nMug,Acme\nCup,Fable\nBowl,Acme");
  expect(await screen.findByText("2 names on your list")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Remove Acme" }));
  expect(screen.getByText("1 name on your list")).toBeTruthy();

  fireEvent.change(screen.getByLabelText(/Pick the right column/), { target: { value: "0" } });
  expect(screen.getByText("3 names on your list")).toBeTruthy();
  expect(screen.getByText("Bowl")).toBeTruthy();
});

it("takes a pasted list, and explains a spreadsheet file", async () => {
  render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Add my brands" }));
  choose("Brands.xlsx", "PK");
  expect(await screen.findByText(/That's a spreadsheet file/)).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Or paste your list"), { target: { value: "Acme\nFable" } });
  fireEvent.click(screen.getByRole("button", { name: "Add this list" }));
  expect(screen.getByText("2 names on your list")).toBeTruthy();
  expect(screen.queryByText(/spreadsheet/)).toBeNull();
  expect((screen.getByLabelText("Or paste your list") as HTMLTextAreaElement).value).toBe("");
});
