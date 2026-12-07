// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Category } from "@/lib/directory";
import CategoryPicker, { categoryHint, categoryLimit, type CategoryChoice } from "./CategoryPicker";

afterEach(cleanup);

const NAMES = ["Bakeries", "Coffee", "Books", "Gifts", "Florists", "Toys"];
const CATEGORIES = NAMES.map((name, i) => ({ id: i + 1, name, slug: name.toLowerCase() }) as Category);

/** The picker as the categories step uses it, starting from the saved categories. */
function Picker({ saved }: { saved: number[] }) {
  const [value, setValue] = useState<CategoryChoice>({ ids: saved, primaryId: saved[0] ?? null });
  return <CategoryPicker idPrefix="t_" categories={CATEGORIES} value={value} onChange={setValue} limit={categoryLimit(saved.length)} />;
}

const chip = (name: string) => screen.getByRole("button", { name: new RegExp(name) }) as HTMLButtonElement;
const hint = () => document.getElementById("t_category_ids-hint")!.textContent;

describe("categoryLimit and categoryHint", () => {
  it("allows three, or as many as an older listing already has", () => {
    expect([0, 2, 3, 5].map(categoryLimit)).toEqual([3, 3, 3, 5]);
  });

  it("explains the limit without suggesting an older listing can add more", () => {
    expect(categoryHint(0, 3)).toBe("Choose at least one category.");
    expect(categoryHint(2, 3)).toBe("Pick up to 3.");
    expect(categoryHint(3, 3)).toBe("That's the most you can pick. To swap one, tap it to remove it, then pick another.");
    expect(categoryHint(5, 5)).toBe(
      "This listing has more categories than new listings can choose (3). You can remove some, but not add more. To swap one, tap it to remove it, then pick another."
    );
    expect(categoryHint(4, 5)).toBe("This listing has more categories than new listings can choose (3). You can remove some, but not go above the 5 it had.");
  });
});

describe("CategoryPicker", () => {
  it("stops new picks at three, but picked ones can be removed", () => {
    render(<Picker saved={[1, 2, 3]} />);
    expect(chip("Gifts").disabled).toBe(true);
    fireEvent.click(chip("Coffee"));
    expect(chip("Coffee").getAttribute("aria-pressed")).toBe("false");
    expect(chip("Gifts").disabled).toBe(false);
    expect(hint()).toBe("Pick up to 3.");
  });

  it("lets an older listing with five remove some and swap, but not grow past five", () => {
    render(<Picker saved={[1, 2, 3, 4, 5]} />);
    expect(hint()).toContain("more categories than new listings can choose (3)");
    expect(chip("Toys").disabled).toBe(true);

    fireEvent.click(chip("Florists"));
    expect(chip("Florists").getAttribute("aria-pressed")).toBe("false");
    expect(chip("Toys").disabled).toBe(false);
    fireEvent.click(chip("Toys"));
    expect(chip("Toys").getAttribute("aria-pressed")).toBe("true");
    expect(chip("Florists").disabled).toBe(true);

    for (const name of ["Bakeries", "Coffee", "Books"]) fireEvent.click(chip(name));
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(2);
  });
});
