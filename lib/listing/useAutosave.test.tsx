// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useAutosave } from "./useAutosave";

/** A save that only finishes when the test says so, to make saves overlap. */
function slowSaves() {
  const calls: { text: string; finish: () => void; fail: () => void }[] = [];
  const save = vi.fn(
    (text: string) =>
      new Promise<void>((resolve, reject) => calls.push({ text, finish: resolve, fail: () => reject(new Error("offline")) }))
  );
  return { save, calls };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useAutosave", () => {
  it("saves a moment after typing stops", async () => {
    const { save } = slowSaves();
    const { rerender } = renderHook(({ v }) => useAutosave(v, save, 1500), { initialProps: { v: "" } });
    rerender({ v: "Hello" });
    await wait(1000);
    expect(save).not.toHaveBeenCalled();
    await wait(600);
    expect(save).toHaveBeenCalledWith("Hello");
  });

  it("never runs two saves at once, so an older one can't land last", async () => {
    const { save, calls } = slowSaves();
    const { rerender, result } = renderHook(({ v }) => useAutosave(v, save, 1500), { initialProps: { v: "" } });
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
    const { rerender } = renderHook(({ v }) => useAutosave(v, save, 1500), { initialProps: { v: "" } });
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
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(v, save, 1500), { initialProps: { v: "" } });
    rerender({ v: "Typed just before leaving" });
    await wait(200);
    unmount();
    await act(async () => {});
    expect(save).toHaveBeenCalledWith("Typed just before leaving");
  });

  it("saves nothing on leaving when everything is saved", async () => {
    const { save, calls } = slowSaves();
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(v, save, 1500), { initialProps: { v: "" } });
    rerender({ v: "Done" });
    await wait(1500);
    await act(async () => calls[0].finish());
    unmount();
    await act(async () => {});
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("settle() cancels the countdown and waits for the save in flight", async () => {
    const { save, calls } = slowSaves();
    const { rerender, result } = renderHook(({ v }) => useAutosave(v, save, 1500), { initialProps: { v: "" } });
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

  it("says so when a save fails, and tries again on the next edit", async () => {
    const { save, calls } = slowSaves();
    const { rerender, result } = renderHook(({ v }) => useAutosave(v, save, 1500), { initialProps: { v: "" } });
    rerender({ v: "A" });
    await wait(1500);
    await act(async () => calls[0].fail());
    expect(result.current.status).toBe("error");
    rerender({ v: "AB" });
    await wait(1500);
    expect(calls.map((c) => c.text)).toEqual(["A", "AB"]);
  });
});
