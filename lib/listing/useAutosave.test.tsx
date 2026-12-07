// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { restoreAutosaveDraft, useAutosave } from "./useAutosave";

/** A save that only finishes when the test says so, to make saves overlap. */
function slowSaves() {
  const calls: { text: string; finish: () => void; fail: () => void }[] = [];
  const save = vi.fn(
    (text: string) =>
      new Promise<void>((resolve, reject) => calls.push({ text, finish: resolve, fail: () => reject(new Error("offline")) }))
  );
  return { save, calls };
}

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => vi.useRealTimers());

/** Hides or shows the tab, as the browser does when switching tabs or leaving the page. */
function setVisibility(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}

async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useAutosave", () => {
  it("saves a moment after typing stops", async () => {
    const { save } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "Hello" });
    await wait(1000);
    expect(save).not.toHaveBeenCalled();
    await wait(600);
    expect(save).toHaveBeenCalledWith("Hello", { keepalive: false });
  });

  it("never runs two saves at once, so an older one can't land last", async () => {
    const { save, calls } = slowSaves();
    const { rerender, result } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "A" });
    await wait(1500);
    expect(calls.map((c) => c.text)).toEqual(["A"]);

    rerender({ v: "AB" });
    await wait(1500);
    expect(calls).toHaveLength(1); // waits for "A"
    expect(result.current.status).toBe("saving");

    await act(async () => calls[0].finish());
    expect(calls.map((c) => c.text)).toEqual(["A", "AB"]);
    await act(async () => calls[1].finish());
    expect(result.current.status).toBe("saved");
  });

  it("saves only the newest text after a slow save", async () => {
    const { save, calls } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "A" });
    await wait(1500);
    rerender({ v: "AB" });
    await wait(1500);
    rerender({ v: "ABC" });
    await wait(1500);
    await act(async () => calls[0].finish());
    await act(async () => calls[1]?.finish());
    expect(calls.map((c) => c.text)).toEqual(["A", "ABC"]);
  });

  it("saves the last edit straight away when the step is left", async () => {
    const { save } = slowSaves();
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "Typed just before leaving" });
    await wait(200);
    unmount();
    await act(async () => {});
    expect(save).toHaveBeenCalledWith("Typed just before leaving", { keepalive: false });
  });

  it("saves nothing on leaving when everything is saved", async () => {
    const { save, calls } = slowSaves();
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "Done" });
    await wait(1500);
    await act(async () => calls[0].finish());
    unmount();
    await act(async () => {});
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("settle() cancels the countdown and waits for the save in flight", async () => {
    const { save, calls } = slowSaves();
    const { rerender, result } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "A" });
    await wait(1500);
    rerender({ v: "AB" });

    let settled = false;
    const settling = result.current.settle().then(() => (settled = true));
    await act(async () => {});
    expect(settled).toBe(false);
    await act(async () => {
      calls[0].finish();
      await settling;
    });
    expect(settled).toBe(true);
    await wait(3000);
    expect(save).toHaveBeenCalledTimes(1); // Continue saves "AB" itself
  });

  it("saves straight away, with keepalive, when the tab is hidden", async () => {
    const { save } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "Typed, then switched tabs" });
    await wait(200);
    setVisibility("hidden");
    await act(async () => {});
    expect(save).toHaveBeenCalledWith("Typed, then switched tabs", { keepalive: true });
    await wait(3000);
    expect(save).toHaveBeenCalledTimes(1); // the countdown was cancelled
    setVisibility("visible");
  });

  it("saves the last edit on a reload, even with an older save still in flight", async () => {
    const { save, calls } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "A" });
    await wait(1500);
    expect(calls.map((c) => c.text)).toEqual(["A"]); // still saving
    rerender({ v: "AB" });
    await wait(200);

    act(() => void window.dispatchEvent(new Event("pagehide")));
    await act(async () => {});
    expect(save).toHaveBeenLastCalledWith("AB", { keepalive: true });
    expect(calls.map((c) => c.text)).toEqual(["A", "AB"]);
  });

  it("does nothing on leaving the page when everything is saved", async () => {
    const { save, calls } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "Done" });
    await wait(1500);
    await act(async () => calls[0].finish());
    act(() => void window.dispatchEvent(new Event("pagehide")));
    setVisibility("hidden");
    await act(async () => {});
    expect(save).toHaveBeenCalledTimes(1);
    setVisibility("visible");
  });

  it("says so when a save fails, and tries again on the next edit", async () => {
    const { save, calls } = slowSaves();
    const { rerender, result } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: "" } });
    rerender({ v: "A" });
    await wait(1500);
    await act(async () => calls[0].fail());
    expect(result.current.status).toBe("error");
    rerender({ v: "AB" });
    await wait(1500);
    expect(calls.map((c) => c.text)).toEqual(["A", "AB"]);
  });
});

describe("useAutosave across a reload (the page reads the listing before the last save lands)", () => {
  const KEY = "listing:example-goods:description";
  const kept = () => JSON.parse(sessionStorage.getItem(`clf_draft:${KEY}`) ?? "null");
  const leavePage = () => act(() => void window.dispatchEvent(new Event("pagehide")));

  /** The old page: "Old text" is saved, the owner types, then reloads before the countdown ends. */
  async function typeThenReload(typed: string) {
    const { save, calls } = slowSaves();
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(v, save, { draftKey: KEY }), {
      initialProps: { v: "Old text" },
    });
    rerender({ v: typed });
    await wait(400);
    leavePage();
    await act(async () => {});
    unmount(); // the browser drops the page; its keepalive save is still on its way
    return calls;
  }

  it("keeps the unsaved text in the tab when the page goes away, and sends it with keepalive", async () => {
    const calls = await typeThenReload("New text");
    expect(calls.map((c) => c.text)).toEqual(["New text"]);
    expect(kept()).toEqual({ text: "New text", bases: ["Old text"] });
  });

  it("starts from the kept text while the server still has the old text, and sends it again", async () => {
    await typeThenReload("New text");

    // The reloaded page read the listing before the keepalive save landed.
    const start = restoreAutosaveDraft(KEY, "Old text");
    expect(start).toBe("New text");
    const { save, calls } = slowSaves();
    renderHook(({ v }) => useAutosave(v, save, { draftKey: KEY, savedValue: "Old text" }), {
      initialProps: { v: start },
    });
    await wait(1500);
    expect(calls.map((c) => c.text)).toEqual(["New text"]);
    expect(kept()).not.toBeNull(); // not confirmed yet
    await act(async () => calls[0].finish());
    expect(kept()).toBeNull();
  });

  it("uses the server text once the save has landed, and forgets the kept text", async () => {
    await typeThenReload("New text");
    expect(restoreAutosaveDraft(KEY, "New text")).toBe("New text");
    expect(kept()).toBeNull();
  });

  it("never lets kept text overwrite newer words saved elsewhere", async () => {
    await typeThenReload("New text");
    expect(restoreAutosaveDraft(KEY, "Changed in another tab")).toBe("Changed in another tab");
    expect(kept()).toBeNull();
  });

  it("restores over an older save that was still in flight, if that one landed first", async () => {
    const { save, calls } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save, { draftKey: KEY }), { initialProps: { v: "" } });
    rerender({ v: "A" });
    await wait(1500); // "A" is on its way
    rerender({ v: "AB" });
    leavePage();
    await act(async () => {});
    expect(calls.map((c) => c.text)).toEqual(["A", "AB"]);
    expect(restoreAutosaveDraft(KEY, "A")).toBe("AB");
  });

  it("drops the kept text once a later save is confirmed", async () => {
    const { save, calls } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save, { draftKey: KEY }), { initialProps: { v: "" } });
    rerender({ v: "Typed, then switched tabs" });
    setVisibility("hidden");
    await act(async () => {});
    expect(kept()?.text).toBe("Typed, then switched tabs");
    setVisibility("visible");
    await act(async () => calls[0].finish());
    expect(kept()).toBeNull();
  });
});
