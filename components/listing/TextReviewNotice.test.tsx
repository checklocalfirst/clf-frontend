// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import type { OwnerTextEdit } from "@/lib/listing/textReview";
import TextReviewNotice from "./TextReviewNotice";

afterEach(cleanup);

const EDIT: OwnerTextEdit = {
  id: 7,
  field: "description",
  status: "in_review",
  value: "Vintage home goods, restored by hand.",
  submitted_at: "2026-12-05T10:00:00Z",
  note: null,
};

/** The notice as a wizard step uses it: withdrawing re-reads the listing, and the edit is gone. */
function Field({ withdraw }: { withdraw: () => Promise<void> }) {
  const [edit, setEdit] = useState<OwnerTextEdit | undefined>(EDIT);
  return (
    <TextReviewNotice
      edit={edit}
      live="Vintage home goods."
      onWithdraw={async () => {
        await withdraw();
        setEdit(undefined);
      }}
    />
  );
}

function renderField(withdraw = vi.fn(async () => {})) {
  render(
    <ToastProvider>
      <Field withdraw={withdraw} />
    </ToastProvider>
  );
  return withdraw;
}

describe("Withdraw my edit", () => {
  it("asks first, and Keep my edit leaves it in review", () => {
    const withdraw = renderField();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw my edit" }));
    expect(screen.getByRole("dialog", { name: "Withdraw your edit?" }).textContent).toContain("Your listing keeps the text it shows now.");
    fireEvent.click(screen.getByRole("button", { name: "Keep my edit" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(withdraw).not.toHaveBeenCalled();
    expect(screen.getByText("In review.")).toBeTruthy();
  });

  it("says the edit was withdrawn and the live text is unchanged", async () => {
    const withdraw = renderField();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw my edit" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Withdraw edit" }));
    });
    expect(withdraw).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Edit withdrawn. Your live text is unchanged.");
    expect(screen.queryByText("In review.")).toBeNull();
  });

  it("shows why next to the button when it fails, and keeps the edit", async () => {
    renderField(vi.fn(async () => Promise.reject(new Error("You're offline. Try again when you're connected."))));
    fireEvent.click(screen.getByRole("button", { name: "Withdraw my edit" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Withdraw edit" }));
    });
    expect(screen.getByRole("alert").textContent).toBe("You're offline. Try again when you're connected.");
    expect(screen.getByText("In review.")).toBeTruthy();
    expect(screen.queryByText("Edit withdrawn. Your live text is unchanged.")).toBeNull();
  });
});
