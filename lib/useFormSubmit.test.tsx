// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError, ERROR_MESSAGES } from "./api";
import { normalizePhoneForDisplay } from "./normalize";
import { useFormSubmit } from "./useFormSubmit";

afterEach(cleanup);

/** A small form wired the way the real pages are. `action` decides what submitting does. */
function TestForm({ action }: { action: () => Promise<unknown> }) {
  const form = useFormSubmit({
    fields: { name: "Business name", phone: { label: "Phone", id: "businessPhone" } },
  });
  const [phone, setPhone] = useState("");
  return (
    <form onSubmit={form.handleSubmit(action)}>
      <ErrorSummary {...form.summary} />
      <FormField label="Business name" {...form.field("name")} defaultValue="" />
      <FormField
        label="Phone"
        {...form.field("phone")}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        normalize={normalizePhoneForDisplay}
        onNormalize={setPhone}
      />
      <button type="submit" disabled={form.submitting}>
        {form.submitting ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
  });
}

describe("useFormSubmit", () => {
  it("shows field errors inline, in the summary, and focuses the first field in page order", async () => {
    render(
      <TestForm
        action={() =>
          Promise.reject(
            ApiError.validation({ phone: "Enter a 10-digit US phone number.", name: "Enter your business name." })
          )
        }
      />
    );
    await submit();

    const name = screen.getByLabelText("Business name");
    const phone = screen.getByLabelText("Phone");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(phone.getAttribute("aria-invalid")).toBe("true");
    // The inline message is tied to the field for screen readers.
    expect(document.getElementById(phone.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "Enter a 10-digit US phone number."
    );

    const summary = screen.getByRole("alert");
    expect(summary.textContent).toContain(ERROR_MESSAGES.validation);
    const link = screen.getByRole("link", { name: "Phone: Enter a 10-digit US phone number." });
    expect(link.getAttribute("href")).toBe("#businessPhone");

    // "name" comes first on the page even though "phone" came first in the error.
    expect(document.activeElement).toBe(name);

    fireEvent.click(link);
    expect(document.activeElement).toBe(phone);
  });

  it("clears a field's error as soon as that field is edited, leaving the others", async () => {
    render(
      <TestForm
        action={() =>
          Promise.reject(ApiError.validation({ phone: "Enter a 10-digit US phone number.", name: "Enter your business name." }))
        }
      />
    );
    await submit();

    const name = screen.getByLabelText("Business name");
    fireEvent.input(name, { target: { value: "Walkthrough Coffee" } });

    expect(name.getAttribute("aria-invalid")).not.toBe("true");
    expect(screen.queryByRole("link", { name: /Business name:/ })).toBeNull();
    expect(screen.getByLabelText("Phone").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("link", { name: "Phone: Enter a 10-digit US phone number." })).toBeTruthy();
  });

  it("never drops an error it can't place: the old body shape appears in the summary", async () => {
    const legacy = new ApiError(400, ERROR_MESSAGES.validationUnplaced, {
      formErrors: ["Phone must be 10 digits"],
      fields: { business_tier: "Pick a plan." },
    });
    render(<TestForm action={() => Promise.reject(legacy)} />);
    await submit();

    const summary = screen.getByRole("alert");
    expect(summary.textContent).toContain("Phone must be 10 digits");
    expect(summary.textContent).toContain("Pick a plan.");
    // Nothing on the form to focus, so focus goes to the summary itself.
    expect(document.activeElement).toBe(summary);
  });

  it("shows a general error (not just field errors) and a generic one for unexpected failures", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(
      <TestForm action={() => Promise.reject(new ApiError(409, "That email already has an account.", { code: "EMAIL_TAKEN" }))} />
    );
    await submit();
    expect(screen.getByRole("alert").textContent).toContain("That email already has an account.");
    unmount();

    render(<TestForm action={() => Promise.reject(new TypeError("x is undefined"))} />);
    await submit();
    expect(screen.getByRole("alert").textContent).toContain(ERROR_MESSAGES.generic);
    expect(consoleError).toHaveBeenCalled();
  });

  it("tracks submitting, ignores a second submit while busy, and clears old errors on success", async () => {
    let finish: () => void = () => {};
    const action = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(ApiError.validation({ name: "Enter your business name." }))
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<TestForm action={action} />);

    await submit();
    expect(screen.queryByRole("alert")).not.toBeNull();

    await submit();
    expect(screen.getByRole("button").textContent).toBe("Saving...");
    expect(screen.queryByRole("alert")).toBeNull();
    // A double click while saving doesn't send twice.
    fireEvent.submit(screen.getByRole("button").closest("form")!);
    expect(action).toHaveBeenCalledTimes(2);

    await act(async () => finish());
    expect(screen.getByRole("button").textContent).toBe("Save");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("FormField normalize on blur", () => {
  it("cleans a valid value and flags a bad one straight away", async () => {
    render(<TestForm action={() => Promise.resolve()} />);
    const phone = screen.getByLabelText("Phone") as HTMLInputElement;

    fireEvent.change(phone, { target: { value: "775.555.0142" } });
    fireEvent.blur(phone);
    expect(phone.value).toBe("(775) 555-0142");
    expect(phone.getAttribute("aria-invalid")).toBeNull();

    fireEvent.change(phone, { target: { value: "555" } });
    fireEvent.blur(phone);
    expect(phone.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/10-digit US phone number/)).toBeTruthy();

    // Editing again clears the hint until the next blur.
    fireEvent.change(phone, { target: { value: "5551" } });
    expect(phone.getAttribute("aria-invalid")).toBeNull();
  });
});
