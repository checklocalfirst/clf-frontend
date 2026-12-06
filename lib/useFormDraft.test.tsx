// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useFormDraft } from "./useFormDraft";

afterEach(cleanup);
beforeEach(() => sessionStorage.clear());

const EMPTY = { name: "", password: "", tier: "basic" };

function DraftForm() {
  const [values, setValues] = useState(EMPTY);
  const draft = useFormDraft("test", values, (saved) => setValues((v) => ({ ...v, ...saved })), {
    omit: ["password"],
  });
  return (
    <div>
      <input aria-label="name" value={values.name} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} />
      <input aria-label="password" value={values.password} onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))} />
      <button onClick={() => draft.clear()}>clear</button>
    </div>
  );
}

describe("useFormDraft", () => {
  it("saves as you type, never saves omitted fields, and restores on the next visit", () => {
    const first = render(<DraftForm />);
    fireEvent.change(screen.getByLabelText("name"), { target: { value: "The Nest" } });
    fireEvent.change(screen.getByLabelText("password"), { target: { value: "hunter22" } });

    const saved = JSON.parse(sessionStorage.getItem("clf_draft:test") ?? "{}");
    expect(saved).toEqual({ name: "The Nest", tier: "basic" });
    first.unmount();

    render(<DraftForm />);
    expect((screen.getByLabelText("name") as HTMLInputElement).value).toBe("The Nest");
    expect((screen.getByLabelText("password") as HTMLInputElement).value).toBe("");
  });

  it("ignores saved keys the form no longer has or whose type changed", () => {
    sessionStorage.setItem("clf_draft:test", JSON.stringify({ name: 42, removed: "x", tier: "premium" }));
    render(<DraftForm />);
    expect((screen.getByLabelText("name") as HTMLInputElement).value).toBe("");
  });

  it("clear() forgets the draft", async () => {
    render(<DraftForm />);
    fireEvent.change(screen.getByLabelText("name"), { target: { value: "The Nest" } });
    await act(async () => fireEvent.click(screen.getByText("clear")));
    expect(sessionStorage.getItem("clf_draft:test")).toBeNull();
  });
});
