// @vitest-environment jsdom
// The website's half of the bot check: a token fetched once, old enough when sent, and the hidden box.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import BotTrap from "@/components/BotTrap";
import { prepareBotCheck, resetBotCheck, TRAP_FIELD, withBotCheck } from "./botCheck";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({ apiFetch }));

const form = () =>
  render(
    <form>
      <BotTrap />
    </form>
  ).container.querySelector("form")!;

beforeEach(() => {
  vi.useFakeTimers();
  resetBotCheck();
  apiFetch.mockReset().mockResolvedValue({ token: "t1" });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("withBotCheck", () => {
  it("sends the token from when the form opened, with no wait once 2 seconds have passed", async () => {
    await prepareBotCheck();
    vi.advanceTimersByTime(5_000);
    expect(await withBotCheck({ email: "a@example.com" }, form())).toEqual({ email: "a@example.com", form_token: "t1" });
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("waits out the rest when someone is very quick", async () => {
    const done = vi.fn();
    void withBotCheck({}, form()).then(done);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(done).toHaveBeenCalledWith({ form_token: "t1" });
  });

  it("gets a new token for a form left open for half a day", async () => {
    await prepareBotCheck();
    vi.advanceTimersByTime(13 * 60 * 60 * 1000);
    apiFetch.mockResolvedValue({ token: "t2" });
    const sent = withBotCheck({}, form());
    await vi.advanceTimersByTimeAsync(2_500);
    expect(await sent).toEqual({ form_token: "t2" });
  });

  it("still sends the form when the token can't be fetched", async () => {
    apiFetch.mockRejectedValue(new Error("offline"));
    expect(await withBotCheck({ a: 1 }, form())).toEqual({ a: 1 });
  });

  it("passes on what a script typed in the hidden box, which people can't reach", async () => {
    await prepareBotCheck();
    vi.advanceTimersByTime(5_000);
    const el = form();
    const box = el.querySelector<HTMLInputElement>(`[name=${TRAP_FIELD}]`)!;
    expect(box.tabIndex).toBe(-1);
    expect(box.closest("[aria-hidden=true]")).not.toBeNull();
    box.value = "spam";
    expect(await withBotCheck({}, el)).toMatchObject({ [TRAP_FIELD]: "spam" });
  });
});
