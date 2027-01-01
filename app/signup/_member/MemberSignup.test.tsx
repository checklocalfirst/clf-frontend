// @vitest-environment jsdom
// The member signup: every problem shown at once (it used to stop at "Passwords do not
// match."), the API's own email wording, a password hint, and every link away keeps ?next=
// (QA, Dec 6: "Log in" dropped it, so a visitor saving a listing never got back to it).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import { resetBotCheck } from "@/lib/botCheck";
import MemberSignup, { checkMemberSignup, SIGNUP_MESSAGES } from "./MemberSignup";

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(), push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, replace: mocks.replace }) }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useAuth: () => ({ user: null, loading: false }),
}));
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  apiFetch: mocks.apiFetch,
}));

const NEXT = "/businesses/juniper-lane";
const GOOD = { firstname: "Sam", lastname: "Lee", email: "Sam@Example.com", phone: "", password: "longenough", confirmPassword: "longenough" };

function fill(values: Partial<Record<"First Name" | "Last Name" | "Email" | "Phone" | "Password" | "Confirm Password", string>>) {
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));

beforeEach(() => {
  resetBotCheck();
  mocks.apiFetch.mockReset().mockResolvedValue({});
});

afterEach(cleanup);

describe("checkMemberSignup", () => {
  it("reports every problem at once, not just the password mismatch", () => {
    const { fields } = checkMemberSignup({ firstname: "", lastname: "", email: "sam@", phone: "555", password: "short", confirmPassword: "other" });
    expect(fields).toEqual({
      firstname: SIGNUP_MESSAGES.firstname,
      lastname: SIGNUP_MESSAGES.lastname,
      email: "Enter a valid email address, like name@example.com.",
      phone: "Enter a 10-digit US phone number, like (775) 555-0142.",
      password: "Use at least 8 characters for your password.",
      confirmPassword: "Passwords do not match.",
    });
  });

  it("sends trimmed, lower-case email and leaves out a blank phone and the confirmation", () => {
    const { body, fields } = checkMemberSignup(GOOD);
    expect(fields).toEqual({});
    expect(body).toEqual({ firstname: "Sam", lastname: "Lee", email: "sam@example.com", password: "longenough" });
  });

  it("asks for the password again when the confirmation is blank", () => {
    expect(checkMemberSignup({ ...GOOD, confirmPassword: "" }).fields).toEqual({ confirmPassword: "Enter your password again." });
  });
});

describe("<MemberSignup>", () => {
  it("says how long the password must be before anyone types", () => {
    render(<MemberSignup next={null} />);
    expect(screen.getByText("8 or more characters.")).toBeTruthy();
  });

  it("shows every problem in the summary and on the fields, and sends nothing", async () => {
    render(<MemberSignup next={null} />);
    fill({ Email: "sam@", Password: "short", "Confirm Password": "different" });
    submit();
    expect(await screen.findAllByText("Passwords do not match.")).not.toHaveLength(0);
    expect(screen.getAllByText("Enter your first name.")).not.toHaveLength(0);
    expect(screen.getAllByText("Enter a valid email address, like name@example.com.")).not.toHaveLength(0);
    expect(screen.getAllByText("Use at least 8 characters for your password.")).not.toHaveLength(0);
    expect(mocks.apiFetch).not.toHaveBeenCalledWith("/auth/signup/user", expect.anything());
  });

  it("lets the form's own messages show, not the browser's", () => {
    const { container } = render(<MemberSignup next={null} />);
    expect(container.querySelector("form")!.noValidate).toBe(true);
  });

  it("the Business account toggle keeps ?next=", () => {
    render(<MemberSignup next={NEXT} />);
    expect(screen.getByRole("link", { name: "BUSINESS ACCOUNT" }).getAttribute("href")).toBe(
      "/signup?type=business&next=%2Fbusinesses%2Fjuniper-lane"
    );
  });

  it("an email that already has an account offers Log in instead, keeping ?next=", async () => {
    mocks.apiFetch.mockRejectedValue(
      new ApiError(409, "An account with this email already exists. Try signing in instead.", {
        code: "EMAIL_TAKEN",
        fields: { email: "An account with this email already exists. Try signing in instead." },
      })
    );
    render(<MemberSignup next={NEXT} />);
    fill({ "First Name": "Sam", "Last Name": "Lee", Email: "sam@example.com", Password: "longenough", "Confirm Password": "longenough" });
    submit();
    expect(await screen.findByText("There's already an account with this email.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Log in instead" }).getAttribute("href")).toBe("/login?next=%2Fbusinesses%2Fjuniper-lane");
    expect(mocks.push).not.toHaveBeenCalled();

    // Changing the email puts the form back to normal.
    fireEvent.input(screen.getByLabelText("Email"), { target: { value: "other@example.com" } });
    expect(screen.queryByText("There's already an account with this email.")).toBeNull();
  });

  it("after signing up, goes to log in and keeps ?next=", async () => {
    render(<MemberSignup next={NEXT} />);
    fill({ "First Name": "Sam", "Last Name": "Lee", Email: "Sam@Example.com", Password: "longenough", "Confirm Password": "longenough" });
    submit();
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login?registered=1&next=%2Fbusinesses%2Fjuniper-lane"));
    expect(mocks.apiFetch).toHaveBeenCalledWith("/auth/signup/user", {
      method: "POST",
      body: JSON.stringify({ firstname: "Sam", lastname: "Lee", email: "sam@example.com", password: "longenough" }),
    });
  });
});
