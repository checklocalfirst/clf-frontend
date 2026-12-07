// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import KeywordsEditor from "./KeywordsEditor";

// An in-memory keyword list whose saves only finish when the test says so, to reproduce
// typing the next keyword while the previous one is still saving.
const api = vi.hoisted(() => {
  const store: { id: number; name: string; category_id: number }[] = [];
  const saves: Array<() => void> = [];
  let nextId = 1;
  return {
    store,
    saves,
    reset: () => (nextId = 1),
    getMyServices: async () => store.map((k) => ({ ...k })),
    createService: (_token: string, _slug: string, body: { name: string; category_id: number }) =>
      new Promise<void>((resolve) => saves.push(() => { store.push({ id: nextId++, ...body }); resolve(); })),
    deleteService: (_token: string, _slug: string, id: number) =>
      new Promise<void>((resolve) => saves.push(() => { store.splice(store.findIndex((k) => k.id === id), 1); resolve(); })),
  };
});
vi.mock("@/lib/business-dashboard", () => ({
  getMyServices: api.getMyServices,
  createService: api.createService,
  deleteService: api.deleteService,
}));
vi.mock("@/lib/useApiResource", async () => {
  const { useState } = await import("react");
  return {
    useApiResource: () => {
      const [data, setData] = useState<unknown[]>([]);
      return { data, loading: false, error: null, refetch: vi.fn(), setData };
    },
  };
});

afterEach(() => {
  cleanup();
  api.store.length = 0;
  api.saves.length = 0;
  api.reset();
});

function type(input: HTMLElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: "Enter" });
}

async function finishNextSave() {
  await waitFor(() => expect(api.saves.length).toBeGreaterThan(0));
  await act(async () => api.saves.shift()!());
}

describe("KeywordsEditor", () => {
  it("keeps a keyword typed while the previous one is still saving", async () => {
    render(<KeywordsEditor token="t" slug="walkthrough-coffee" categoryId={10} />);
    const input = screen.getByLabelText("Keywords you know you want") as HTMLInputElement;

    type(input, "espresso");
    type(input, "coffee beans");
    expect(input.value).toBe("");
    expect(screen.getByText("coffee beans")).toBeTruthy(); // shown while it waits

    await finishNextSave();
    await finishNextSave();
    await waitFor(() => expect(api.store.map((k) => k.name)).toEqual(["espresso", "coffee beans"]));
  });

  it("keeps a keyword added while a remove is still saving", async () => {
    render(<KeywordsEditor token="t" slug="walkthrough-coffee" categoryId={10} />);
    const input = screen.getByLabelText("Keywords you know you want") as HTMLInputElement;
    type(input, "espresso");
    await finishNextSave();
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove espresso" })).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: "Remove espresso" }));
    type(input, "pour over"); // while the remove is still saving
    expect(input.value).toBe("");
    expect(screen.getByText("pour over")).toBeTruthy();

    await finishNextSave(); // the remove
    await finishNextSave(); // then the add
    await waitFor(() => expect(api.store.map((k) => k.name)).toEqual(["pour over"]));
    expect(input.value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("adds every keyword in a comma-separated list, in order, without repeats", async () => {
    render(<KeywordsEditor token="t" slug="walkthrough-coffee" categoryId={10} />);
    const input = screen.getByLabelText("Keywords you know you want") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "latte, mocha,  Latte , decaf," } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(input.value).toBe("");

    await finishNextSave();
    await finishNextSave();
    await finishNextSave();
    await waitFor(() => expect(api.store.map((k) => k.name)).toEqual(["latte", "mocha", "decaf"]));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("skips keywords in a list that are already saved", async () => {
    render(<KeywordsEditor token="t" slug="walkthrough-coffee" categoryId={10} />);
    const input = screen.getByLabelText("Keywords you know you want") as HTMLInputElement;
    type(input, "espresso");
    await finishNextSave();
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove espresso" })).toBeTruthy());

    type(input, "Espresso, cortado");
    await finishNextSave();
    await waitFor(() => expect(api.store.map((k) => k.name)).toEqual(["espresso", "cortado"]));
    expect(api.saves).toHaveLength(0);
    expect(input.value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("refuses a duplicate in any case and gives the text back", async () => {
    render(<KeywordsEditor token="t" slug="walkthrough-coffee" categoryId={10} />);
    const input = screen.getByLabelText("Keywords you know you want") as HTMLInputElement;

    type(input, "espresso");
    type(input, "Espresso");
    await finishNextSave();

    await waitFor(() => expect(screen.getAllByText(/"Espresso" is already on your list\./).length).toBeGreaterThan(0));
    expect(input.value).toBe("Espresso");
    expect(api.store).toHaveLength(1);
  });
});
