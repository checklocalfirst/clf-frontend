// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import AccessLevelControl from "./AccessLevelControl";

const mocks = vi.hoisted(() => ({ setAccess: vi.fn(), success: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token" }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: vi.fn() }) }));
vi.mock("@/lib/admin/users", () => ({ setAdminUserAccess: mocks.setAccess }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AccessLevelControl", () => {
  it("gives a member team access", async () => {
    mocks.setAccess.mockResolvedValue({ user_id: "u2", account_type: "team" });
    const onChanged = vi.fn();
    render(<AccessLevelControl userId="u2" current="user" onChanged={onChanged} />);
    const save = screen.getByRole("button", { name: "Save access" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Access"), { target: { value: "team" } });
    expect(screen.getByText(/the team pages only/)).toBeTruthy();
    fireEvent.click(save);
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(mocks.setAccess).toHaveBeenCalledWith("token", "u2", "team");
    expect(mocks.success).toHaveBeenCalledWith("Access saved.");
  });

  it("shows the API's reason when it refuses", async () => {
    mocks.setAccess.mockRejectedValue(new ApiError(400, "This is the last admin account. Make someone else an admin first.", { code: "LAST_ADMIN" }));
    const onChanged = vi.fn();
    render(<AccessLevelControl userId="u2" current="admin" onChanged={onChanged} />);
    fireEvent.change(screen.getByLabelText("Access"), { target: { value: "team" } });
    fireEvent.click(screen.getByRole("button", { name: "Save access" }));
    expect((await screen.findByRole("alert")).textContent).toBe("This is the last admin account. Make someone else an admin first.");
    expect(onChanged).not.toHaveBeenCalled();
  });
});
