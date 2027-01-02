// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import FilesView from "./FilesView";
import NotesView from "./NotesView";

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(), apiFetchFile: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { user_id: "u1", access_token: "token", accountType: "admin" } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: mocks.error }) }));
vi.mock("@/lib/api", async (original) => ({ ...(await original<object>()), apiFetch: mocks.apiFetch, apiFetchFile: mocks.apiFetchFile }));

const at = "2026-12-30T00:00:00Z";
const FILES = [
  { id: 1, name: "Lease.pdf", size_bytes: 2048, visibility: "private", by: "Tessa", created_at: at, can_change: true },
  { id: 2, name: "Flyer.png", size_bytes: 5_000_000, visibility: "team", by: "Bella", created_at: at, can_change: true },
];
const NOTES = [{ id: 7, title: "Monday meeting", body: "Bring **flyers**", visibility: "team", version: 3, by: "Bella", updated_at: at, can_delete: true }];
let canKeepPrivate: boolean;
let answer: (path: string, method: string) => unknown;
const calls = (method: string) => mocks.apiFetch.mock.calls.filter(([, options]) => options.method === method);
const bodyOf = (method: string) => JSON.parse(calls(method)[0][1].body);

beforeEach(() => {
  vi.clearAllMocks();
  canKeepPrivate = true;
  answer = () => ({});
  mocks.apiFetch.mockImplementation(async (path: string, { method = "GET" }: { method?: string }) => {
    if (method !== "GET") return answer(path, method);
    return path === "/team/files" ? { files: FILES, can_keep_private: canKeepPrivate } : { notes: NOTES, can_keep_private: canKeepPrivate };
  });
});
afterEach(cleanup);

const pick = (...names: string[]) => fireEvent.change(screen.getByLabelText("Choose files"), { target: { files: names.map((name) => new File(["x"], name)) } });

describe("FilesView", () => {
  it("adds a file as Only Tessa unless something else is chosen, and goes back to that after sharing one", async () => {
    render(<FilesView />);
    const mine = (await screen.findByRole("radio", { name: "Only Tessa" })) as HTMLInputElement;
    expect(mine.checked).toBe(true);
    pick("a.pdf");
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("File added."));
    expect(calls("POST")[0][1].body.get("visibility")).toBe("private");

    fireEvent.click(screen.getByRole("radio", { name: "Everyone on the team" }));
    pick("b.pdf");
    await waitFor(() => expect(calls("POST")).toHaveLength(2));
    expect(calls("POST")[1][1].body.get("visibility")).toBe("team");
    await waitFor(() => expect(mine.checked).toBe(true));
  });

  it("offers no private setting to anyone else, and says the team will see it", async () => {
    canKeepPrivate = false;
    render(<FilesView />);
    expect(await screen.findByText("Everyone on the team will see this.")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    pick("a.pdf");
    await waitFor(() => expect(calls("POST")).toHaveLength(1));
    expect(calls("POST")[0][1].body.get("visibility")).toBe("team");
  });

  it("adds the rest when one of several can't be added, and says which", async () => {
    let sent = 0;
    answer = () => {
      if (sent++ === 0) throw new ApiError(400, "Choose a Word file.");
      return {};
    };
    render(<FilesView />);
    await screen.findByText("Lease.pdf");
    pick("bad.exe", "good.pdf");
    expect(await screen.findByText("bad.exe: Choose a Word file.")).toBeTruthy();
    expect(mocks.success).toHaveBeenCalledWith("File added.");
  });

  it("finds files, downloads one, and asks before deleting", async () => {
    URL.createObjectURL = vi.fn(() => "blob:x");
    mocks.apiFetchFile.mockResolvedValue(new Blob(["x"]));
    render(<FilesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Download Lease.pdf" }));
    await waitFor(() => expect(mocks.apiFetchFile).toHaveBeenCalledWith("/team/files/1/content", { token: "token" }));

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "fly" } });
    expect(screen.queryByText("Lease.pdf")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Delete Flyer.png" }));
    expect(calls("DELETE")).toHaveLength(0);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete it" }));
    await waitFor(() => expect(calls("DELETE")[0][0]).toBe("/team/files/2"));
  });
});

describe("NotesView", () => {
  it("starts a new note as Only Tessa", async () => {
    render(<NotesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Write a note" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Idea" } });
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Words" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the note" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Note saved."));
    expect(bodyOf("POST")).toEqual({ title: "Idea", body: "Words", visibility: "private" });
  });

  it("saves with the version that was open, and keeps the words when someone else saved first", async () => {
    answer = () => {
      throw new ApiError(409, "Someone else saved this note.");
    };
    render(<NotesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Monday meeting" }));
    expect(screen.getByText("flyers").tagName).toBe("STRONG");
    fireEvent.click(screen.getByRole("button", { name: "Change Monday meeting" }));
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Mine" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the note" }));
    expect(await screen.findByText("Someone else saved this note.")).toBeTruthy();
    expect(bodyOf("PUT")).toMatchObject({ body: "Mine", version: 3, visibility: "team" });
    expect((screen.getByLabelText("Note") as HTMLTextAreaElement).value).toBe("Mine");
  });

  it("asks before throwing away what was typed", async () => {
    render(<NotesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Write a note" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Idea" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Keep writing" }));
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Idea");
  });
});
