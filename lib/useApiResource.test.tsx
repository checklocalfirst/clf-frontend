// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BusinessProvider, useBusiness } from "@/components/dashboard/BusinessContext";
import { AuthProvider } from "./auth";
import { writeSession, type Session } from "./session";
import { useApiResource } from "./useApiResource";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
const getMyBusiness = vi.hoisted(() => vi.fn());
vi.mock("@/lib/business-dashboard", () => ({ getMyBusiness }));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.clearAllMocks();
});

const owner: Session = { user_id: "owner-1", email: "owner@example.com", accountType: "business", access_token: "token-1" };

/** Something an owner is in the middle of: text typed into a box. */
function Draft() {
  const { business, refetch } = useBusiness();
  const [text, setText] = useState("");
  return (
    <div>
      <p>{business.name}</p>
      <label>
        About
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button type="button" onClick={refetch}>
        Reload
      </button>
    </div>
  );
}

async function renderDashboard() {
  writeSession(owner);
  render(
    <AuthProvider>
      <BusinessProvider>
        <Draft />
      </BusinessProvider>
    </AuthProvider>
  );
  await screen.findByText("Juniper Lane");
  fireEvent.change(screen.getByLabelText("About"), { target: { value: "Half-written answer" } });
}

describe("a session refresh doesn't wipe work in progress", () => {
  it("keeps the dashboard mounted, and doesn't refetch, when the token changes", async () => {
    getMyBusiness.mockResolvedValue({ id: 9, name: "Juniper Lane" });
    await renderDashboard();
    expect(getMyBusiness).toHaveBeenCalledTimes(1);

    // What apiFetch does after refreshing the session (or another tab does, via storage).
    act(() => writeSession({ ...owner, access_token: "token-2" }));
    await act(async () => {});

    expect(screen.queryByRole("status")).toBeNull(); // no spinner
    expect((screen.getByLabelText("About") as HTMLInputElement).value).toBe("Half-written answer");
    expect(getMyBusiness).toHaveBeenCalledTimes(1);
  });

  it("keeps the dashboard mounted while it refetches, and uses the newest token", async () => {
    getMyBusiness.mockResolvedValue({ id: 9, name: "Juniper Lane" });
    await renderDashboard();
    act(() => writeSession({ ...owner, access_token: "token-2" }));

    let finish: (value: unknown) => void = () => {};
    getMyBusiness.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    fireEvent.click(screen.getByText("Reload"));
    expect(screen.queryByRole("status")).toBeNull();
    expect((screen.getByLabelText("About") as HTMLInputElement).value).toBe("Half-written answer");
    expect(getMyBusiness).toHaveBeenLastCalledWith("token-2");

    await act(async () => finish({ id: 9, name: "Juniper Lane Plants" }));
    expect(screen.getByText("Juniper Lane Plants")).toBeTruthy();
    expect((screen.getByLabelText("About") as HTMLInputElement).value).toBe("Half-written answer");
  });
});

describe("useApiResource", () => {
  function Probe({ fetcher }: { fetcher: (token: string) => Promise<string> }) {
    const { data, loading } = useApiResource(fetcher);
    return <p>{loading ? "loading" : data}</p>;
  }

  it("drops the last person's data as soon as someone else signs in, then loads theirs", async () => {
    const fetcher = vi.fn(async (token: string) => `data for ${token}`);
    writeSession(owner);
    render(
      <AuthProvider>
        <Probe fetcher={fetcher} />
      </AuthProvider>
    );
    expect(await screen.findByText("data for token-1")).toBeTruthy();

    let finish: (value: string) => void = () => {};
    fetcher.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    act(() => writeSession({ ...owner, user_id: "owner-2", access_token: "token-9" }));
    expect(screen.queryByText("data for token-1")).toBeNull();
    expect(screen.getByText("loading")).toBeTruthy();

    await act(async () => finish("data for token-9"));
    expect(screen.getByText("data for token-9")).toBeTruthy();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("waits for a signed-in person", async () => {
    const fetcher = vi.fn(async () => "x");
    render(
      <AuthProvider>
        <Probe fetcher={fetcher} />
      </AuthProvider>
    );
    await act(async () => {});
    expect(fetcher).not.toHaveBeenCalled();
  });
});
