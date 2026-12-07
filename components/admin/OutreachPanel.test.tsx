// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import type { OutreachAudience, OutreachPreview } from "@/lib/admin/outreach";
import OutreachPanel from "./OutreachPanel";

const mocks = vi.hoisted(() => ({ previewOutreach: vi.fn(), sendOutreach: vi.fn() }));

vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));
vi.mock("@/lib/admin/outreach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/outreach")>()),
  previewOutreach: mocks.previewOutreach,
  sendOutreach: mocks.sendOutreach,
}));

const PREVIEW: OutreachPreview = {
  count: 2,
  skipped: [{ id: 30, reason: "Sent this email 2 days ago" }],
  sample: {
    to: "jordan@example.com",
    subject: "A few things left on your listing",
    html: "<p>Hi Jordan</p>",
    text: "Hi Jordan",
  },
};

const names: Record<number, string> = { 10: "Sierra Bakes", 20: "Washoe Hardware", 30: "Truckee Books" };

function panel(audience: OutreachAudience, onSent = vi.fn()) {
  return (
    <ToastProvider>
      <OutreachPanel
        audience={audience}
        title="Send “Finish your listing”"
        recipient={{ one: "owner", many: "owners" }}
        nameFor={(id) => names[Number(id)] ?? String(id)}
        onSent={onSent}
      />
    </ToastProvider>
  );
}

const three: OutreachAudience = { kind: "finish_listing", business_ids: [10, 20, 30] };

async function click(name: RegExp | string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

beforeEach(() => {
  mocks.previewOutreach.mockResolvedValue(PREVIEW);
  mocks.sendOutreach.mockResolvedValue({ sent: 2, skipped: 1, failed: 0, skips: [], failures: [] });
});

afterEach(cleanup);

describe("OutreachPanel", () => {
  it("can't preview with nobody selected", () => {
    render(panel({ kind: "finish_listing", business_ids: [] }));
    expect((screen.getByRole("button", { name: /Preview email/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: /^Send to/ })).toBeNull();
  });

  it("shows a preview first, and keeps Send disabled until the admin confirms", async () => {
    const onSent = vi.fn();
    render(panel(three, onSent));

    // No send action exists before a preview.
    expect(screen.queryByRole("button", { name: /^Send to/ })).toBeNull();
    await click("Preview email to 3 owners");
    expect(mocks.previewOutreach).toHaveBeenCalledWith("admin-token", three);

    expect(screen.getByRole("heading", { name: "Preview: 2 owners will get this email" })).toBeTruthy();
    expect(screen.getByText("A few things left on your listing")).toBeTruthy();
    expect(screen.getByText("Truckee Books: Sent this email 2 days ago")).toBeTruthy();
    // The email HTML is isolated in a sandboxed frame, never put into the admin page.
    const frame = screen.getByTitle("Email preview: A few things left on your listing");
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(screen.queryByText("Hi Jordan", { selector: "p" })).toBeNull();

    const send = screen.getByRole("button", { name: "Send to 2" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.click(send);
    expect(mocks.sendOutreach).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText("I've checked this email. Send it to 2 owners."));
    expect(send.disabled).toBe(false);
    await click("Send to 2");

    expect(mocks.sendOutreach).toHaveBeenCalledTimes(1);
    expect(mocks.sendOutreach).toHaveBeenCalledWith("admin-token", three);
    expect(screen.getByRole("heading", { name: "Sent 2. Skipped 1. Failed 0." })).toBeTruthy();
    expect(onSent).toHaveBeenCalled();
  });

  it("voids the preview when the selection changes", async () => {
    const { rerender } = render(panel(three));
    await click("Preview email to 3 owners");
    fireEvent.click(screen.getByLabelText("I've checked this email. Send it to 2 owners."));

    rerender(panel({ kind: "finish_listing", business_ids: [10, 20] }));
    expect(screen.queryByRole("button", { name: /^Send to/ })).toBeNull();
    expect(screen.getByText("The selection changed. Preview again before sending.")).toBeTruthy();
  });

  it("has nothing to send when everyone selected was skipped", async () => {
    mocks.previewOutreach.mockResolvedValue({ count: 0, skipped: PREVIEW.skipped, sample: null });
    render(panel(three));
    await click("Preview email to 3 owners");

    expect(screen.getByText("Nobody to send to: everyone selected was skipped.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Send to/ })).toBeNull();
  });

  it("words a recent-email skip with the same relative time as the lists", async () => {
    // 2 days and 20 hours ago: the API's own reason rounds down ("2 days"); the lists'
    // TimeAgo rounds to the nearest ("3 days"), and the skip must agree with the lists.
    const lastSentAt = new Date(Date.now() - (2 * 24 + 20) * 3600 * 1000).toISOString();
    mocks.previewOutreach.mockResolvedValue({
      ...PREVIEW,
      skipped: [{ id: 30, reason: "Emailed 2 days ago", lastSentAt }],
    });
    render(panel(three));
    await click("Preview email to 3 owners");

    const item = screen.getByText(/^Truckee Books:/);
    expect(item.textContent).toBe("Truckee Books: Emailed 3 days ago");
    expect(item.querySelector("time")?.getAttribute("dateTime")).toBe(lastSentAt);
  });
});
