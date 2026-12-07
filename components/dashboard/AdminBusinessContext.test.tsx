// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AuthProvider } from "@/lib/auth";
import { writeSession } from "@/lib/session";
import { AdminBusinessProvider, useAdminBusiness } from "./AdminBusinessContext";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
const getAdminBusinessFull = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin/businesses", () => ({ getAdminBusinessFull }));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.clearAllMocks();
});

function Edit() {
  const { business, refetch } = useAdminBusiness();
  const [note, setNote] = useState("");
  return (
    <div>
      <p>{business.name}</p>
      <label>
        Note
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button type="button" onClick={refetch}>
        Reload
      </button>
    </div>
  );
}

function renderAt(id: number) {
  return (
    <AuthProvider>
      <AdminBusinessProvider id={id}>
        <Edit />
      </AdminBusinessProvider>
    </AuthProvider>
  );
}

describe("AdminBusinessProvider", () => {
  it("keeps an admin's edit on screen through a token refresh and a refetch", async () => {
    writeSession({ user_id: "admin-1", email: "admin@example.com", accountType: "admin", access_token: "t1" });
    getAdminBusinessFull.mockImplementation(async (_t: string, id: number) => ({ id, name: `Business ${id}` }));
    render(renderAt(9));
    await screen.findByText("Business 9");
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Half done" } });

    act(() => writeSession({ user_id: "admin-1", email: "admin@example.com", accountType: "admin", access_token: "t2" }));
    fireEvent.click(screen.getByText("Reload"));
    expect((screen.getByLabelText("Note") as HTMLInputElement).value).toBe("Half done");
    await act(async () => {});
    expect((screen.getByLabelText("Note") as HTMLInputElement).value).toBe("Half done");
  });

  it("never shows one business under another's id", async () => {
    writeSession({ user_id: "admin-1", email: "admin@example.com", accountType: "admin", access_token: "t1" });
    getAdminBusinessFull.mockImplementation(async (_t: string, id: number) => ({ id, name: `Business ${id}` }));
    const { rerender } = render(renderAt(9));
    await screen.findByText("Business 9");

    getAdminBusinessFull.mockReturnValue(new Promise(() => {}));
    rerender(renderAt(10));
    expect(screen.queryByText("Business 9")).toBeNull();
  });
});
